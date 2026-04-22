"""
DD Engine — Backend API
Run: python app.py
"""
import os, json, re, bcrypt, datetime
import fitz, pdfplumber, anthropic
from flask import Flask, request, jsonify, Response, stream_with_context
from flask_sqlalchemy import SQLAlchemy
from flask_jwt_extended import (
    JWTManager, create_access_token,
    jwt_required, get_jwt_identity
)
from flask_cors import CORS
from werkzeug.utils import secure_filename
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

app = Flask(__name__)
CORS(app, origins=[
    "http://localhost:5173",
    "http://localhost:3000",
    "https://ddengine.vercel.app"
])

app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///ddengine.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['JWT_SECRET_KEY'] = os.environ.get('JWT_SECRET', 'dd-engine-secret-change-in-prod')
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = datetime.timedelta(days=7)
app.config['MAX_CONTENT_LENGTH'] = 50 * 1024 * 1024

UPLOAD_FOLDER = 'uploads'
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

db  = SQLAlchemy(app)
jwt = JWTManager(app)

MODEL      = "claude-opus-4-5"
MAX_TOKENS = 4000


# ── MODELS ───────────────────────────────────────────────────────────

class User(db.Model):
    id           = db.Column(db.Integer, primary_key=True)
    email        = db.Column(db.String(120), unique=True, nullable=False)
    name         = db.Column(db.String(80), nullable=False)
    password     = db.Column(db.String(200), nullable=False)
    created_at   = db.Column(db.DateTime, default=datetime.datetime.utcnow)
    analyses     = db.relationship('Analysis', backref='user', lazy=True)

class Analysis(db.Model):
    id           = db.Column(db.Integer, primary_key=True)
    user_id      = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    filename     = db.Column(db.String(200), nullable=False)
    company      = db.Column(db.String(200))
    verdict      = db.Column(db.String(50))
    result_json  = db.Column(db.Text)
    created_at   = db.Column(db.DateTime, default=datetime.datetime.utcnow)

    def to_dict(self):
        return {
            'id':         self.id,
            'filename':   self.filename,
            'company':    self.company,
            'verdict':    self.verdict,
            'created_at': self.created_at.isoformat(),
            'result':     json.loads(self.result_json) if self.result_json else None,
        }


# ── PARSER ───────────────────────────────────────────────────────────

def parse_pdf(path):
    doc  = fitz.open(path)
    text = "\n".join(p.get_text() for p in doc)
    doc.close()

    tables_text = []
    with pdfplumber.open(path) as pdf:
        for i, page in enumerate(pdf.pages):
            for table in page.extract_tables():
                if not table: continue
                clean = [r for r in table if any(c and str(c).strip() for c in r)]
                if len(clean) < 2: continue
                rows = [" | ".join(str(c or "").strip() for c in r) for r in clean]
                tables_text.append(f"[Tabla pág {i+1}]\n" + "\n".join(rows))

    combined  = ("=== TABLAS ===\n" + "\n\n".join(tables_text) + "\n\n" if tables_text else "")
    combined += "=== TEXTO ===\n" + text
    combined  = re.sub(r'\((\d[\d.,]*)\)', r'-\1', combined)
    combined  = re.sub(r'\n{3,}', '\n\n', combined)

    if len(combined) > 60000:
        combined = combined[:60000] + "\n\n[... truncado ...]"
    return combined


SYSTEM_PROMPT = """Eres un analista senior de Private Equity con 15 años de experiencia
en due diligence financiero de operaciones M&A y buyouts.

Analiza el P&L / estado financiero proporcionado e identifica red flags críticos.
Sé directo, específico y usa los números exactos del documento.

Responde ÚNICAMENTE con JSON válido, sin texto adicional ni bloques markdown:
{
  "company": "nombre de la empresa",
  "verdict": "ALTO RIESGO | RIESGO MEDIO | BAJO RIESGO",
  "summary": "2 frases de resumen ejecutivo con los hallazgos más críticos",
  "metrics": {
    "revenue_growth": "XX% (YoY último año)",
    "ebitda_margin": "XX% (último año)",
    "net_debt_ebitda": "X.Xx",
    "revenue_quality": "Alta | Media | Baja"
  },
  "flags": [
    {
      "title": "título conciso del red flag",
      "severity": "ALTA | MEDIA | BAJA",
      "finding": "explicación de 2-3 frases del hallazgo y por qué importa a un inversor PE",
      "evidence": "cifra o dato concreto del documento que lo soporta",
      "question": "pregunta específica para el management call"
    }
  ]
}

Identifica entre 4 y 8 red flags, ordenados de mayor a menor severidad."""

DD_QUESTIONS = [
    "¿Hay ingresos extraordinarios o no recurrentes incluidos en el EBITDA?",
    "¿El margen EBITDA mejora o se deteriora con el crecimiento?",
    "¿La deuda financiera neta ha aumentado desproporcionadamente?",
    "¿Los gastos financieros consumen más del 30% del EBIT?",
    "¿El tipo efectivo de impuestos es anómalamente bajo o alto?",
    "¿El beneficio neto crece en línea con el EBITDA?",
    "¿Hay partidas de gastos con crecimiento inusual vs ingresos?",
]


# ── AUTH ROUTES ───────────────────────────────────────────────────────

@app.route('/api/auth/register', methods=['POST'])
def register():
    data  = request.json
    email = data.get('email', '').strip().lower()
    name  = data.get('name', '').strip()
    pwd   = data.get('password', '')

    if not email or not name or not pwd:
        return jsonify({'error': 'Todos los campos son obligatorios'}), 400
    if len(pwd) < 6:
        return jsonify({'error': 'La contraseña debe tener al menos 6 caracteres'}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({'error': 'Ya existe una cuenta con ese email'}), 400

    hashed = bcrypt.hashpw(pwd.encode(), bcrypt.gensalt()).decode()
    user   = User(email=email, name=name, password=hashed)
    db.session.add(user)
    db.session.commit()

    token = create_access_token(identity=str(user.id))
    return jsonify({'token': token, 'user': {'id': user.id, 'name': user.name, 'email': user.email}}), 201


@app.route('/api/auth/login', methods=['POST'])
def login():
    data  = request.json
    email = data.get('email', '').strip().lower()
    pwd   = data.get('password', '')

    user = User.query.filter_by(email=email).first()
    if not user or not bcrypt.checkpw(pwd.encode(), user.password.encode()):
        return jsonify({'error': 'Email o contraseña incorrectos'}), 401

    token = create_access_token(identity=str(user.id))
    return jsonify({'token': token, 'user': {'id': user.id, 'name': user.name, 'email': user.email}})


@app.route('/api/auth/me', methods=['GET'])
@jwt_required()
def me():
    user = User.query.get(int(get_jwt_identity()))
    if not user:
        return jsonify({'error': 'Usuario no encontrado'}), 404
    return jsonify({'id': user.id, 'name': user.name, 'email': user.email})


# ── ANALYSIS ROUTES ───────────────────────────────────────────────────

@app.route('/api/analyze', methods=['POST'])
@jwt_required()
def analyze():
    if 'file' not in request.files:
        return jsonify({'error': 'No se recibió archivo'}), 400

    file = request.files['file']
    if not file.filename.endswith('.pdf'):
        return jsonify({'error': 'Solo se aceptan PDFs'}), 400

    filename = secure_filename(file.filename)
    path     = os.path.join(UPLOAD_FOLDER, filename)
    file.save(path)

    try:
        doc_text = parse_pdf(path)
    except Exception as e:
        return jsonify({'error': f'Error parseando PDF: {e}'}), 500

    user_id = int(get_jwt_identity())

    def generate():
        api_key = os.environ.get("ANTHROPIC_API_KEY")
        if not api_key:
            yield f"data: {json.dumps({'type':'error','msg':'ANTHROPIC_API_KEY no configurada'})}\n\n"
            return

        client = anthropic.Anthropic(api_key=api_key)
        stages = [
            "Parseando estados financieros...",
            "Identificando secciones clave...",
            "Analizando márgenes y tendencias...",
            "Calculando ratios de apalancamiento...",
            "Detectando ingresos no recurrentes...",
            "Evaluando calidad del beneficio neto...",
            "Identificando anomalías fiscales...",
            "Priorizando red flags por severidad...",
        ]
        import time
        for i, stage in enumerate(stages):
            yield f"data: {json.dumps({'type':'progress','step':i+1,'total':len(stages),'msg':stage})}\n\n"
            time.sleep(0.35)

        yield f"data: {json.dumps({'type':'progress','step':9,'total':9,'msg':'Claude analizando...'})}\n\n"

        full = ""
        questions_block = "\n".join(f"- {q}" for q in DD_QUESTIONS)
        prompt = f"Ten en cuenta especialmente:\n{questions_block}\n\nDOCUMENTO:\n{doc_text}"

        try:
            with client.messages.stream(
                model=MODEL, max_tokens=MAX_TOKENS,
                system=SYSTEM_PROMPT,
                messages=[{"role": "user", "content": prompt}]
            ) as stream:
                for chunk in stream.text_stream:
                    full += chunk

            clean = re.sub(r'```(?:json)?|```', '', full).strip()
            try:
                result = json.loads(clean)
            except:
                m = re.search(r'\{.*\}', clean, re.DOTALL)
                result = json.loads(m.group()) if m else {"error": "Parse error"}

            # Guardar en DB
            analysis = Analysis(
                user_id     = user_id,
                filename    = filename,
                company     = result.get('company', filename),
                verdict     = result.get('verdict', ''),
                result_json = json.dumps(result),
            )
            db.session.add(analysis)
            db.session.commit()

            yield f"data: {json.dumps({'type':'result','data':result,'analysis_id':analysis.id})}\n\n"

        except Exception as e:
            yield f"data: {json.dumps({'type':'error','msg':str(e)})}\n\n"

    return Response(
        stream_with_context(generate()),
        mimetype='text/event-stream',
        headers={'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no'}
    )


@app.route('/api/analyses', methods=['GET'])
@jwt_required()
def get_analyses():
    user_id  = int(get_jwt_identity())
    analyses = Analysis.query.filter_by(user_id=user_id)\
                             .order_by(Analysis.created_at.desc()).all()
    return jsonify([a.to_dict() for a in analyses])


@app.route('/api/analyses/<int:aid>', methods=['GET'])
@jwt_required()
def get_analysis(aid):
    user_id  = int(get_jwt_identity())
    analysis = Analysis.query.filter_by(id=aid, user_id=user_id).first()
    if not analysis:
        return jsonify({'error': 'No encontrado'}), 404
    return jsonify(analysis.to_dict())


@app.route('/api/analyses/<int:aid>/export', methods=['GET'])
@jwt_required()
def export_pdf(aid):
    user_id  = int(get_jwt_identity())
    analysis = Analysis.query.filter_by(id=aid, user_id=user_id).first()
    if not analysis:
        return jsonify({'error': 'No encontrado'}), 404

    result = json.loads(analysis.result_json)
    path   = f"/tmp/dd_report_{aid}.pdf"
    _generate_pdf(result, analysis, path)

    with open(path, 'rb') as f:
        data = f.read()

    return Response(
        data,
        mimetype='application/pdf',
        headers={
            'Content-Disposition': f'attachment; filename=DD_Report_{analysis.company}.pdf',
            'Content-Length': len(data),
        }
    )


def _generate_pdf(result, analysis, path):
    doc   = SimpleDocTemplate(path, pagesize=A4,
                               leftMargin=2*cm, rightMargin=2*cm,
                               topMargin=2*cm, bottomMargin=2*cm)
    story = []
    styles = getSampleStyleSheet()

    dark  = colors.HexColor('#0d0f12')
    gold  = colors.HexColor('#c9a96e')
    red_c = colors.HexColor('#ef4444')
    amb_c = colors.HexColor('#f59e0b')
    grn_c = colors.HexColor('#10b981')
    gray  = colors.HexColor('#6b7280')
    light = colors.HexColor('#e2e8f0')

    h1 = ParagraphStyle('h1', fontSize=22, textColor=light,  fontName='Helvetica-Bold', spaceAfter=6)
    h2 = ParagraphStyle('h2', fontSize=13, textColor=gold,   fontName='Helvetica-Bold', spaceAfter=4, spaceBefore=16)
    body  = ParagraphStyle('body',  fontSize=10, textColor=gray,  fontName='Helvetica', leading=15, spaceAfter=6)
    small = ParagraphStyle('small', fontSize=9,  textColor=gray,  fontName='Helvetica-Oblique', leading=13)
    evid  = ParagraphStyle('evid',  fontSize=9,  textColor=colors.HexColor('#3b82f6'), fontName='Helvetica', leading=13, spaceAfter=4)

    # Header
    story.append(Paragraph("DD Engine", h1))
    story.append(Paragraph(f"Informe de Due Diligence — {result.get('company','')}", ParagraphStyle('sub', fontSize=12, textColor=gold, fontName='Helvetica', spaceAfter=4)))
    story.append(Paragraph(f"Generado el {analysis.created_at.strftime('%d/%m/%Y %H:%M')} · {analysis.filename}", small))
    story.append(HRFlowable(width='100%', thickness=0.5, color=gold, spaceAfter=12))

    # Verdict
    verdict = result.get('verdict','')
    vc = red_c if 'ALTO' in verdict else (amb_c if 'MEDIO' in verdict else grn_c)
    story.append(Paragraph(f'Veredicto: <font color="#{vc.hexval()[2:]}"><b>{verdict}</b></font>', ParagraphStyle('v', fontSize=13, textColor=light, fontName='Helvetica', spaceAfter=6)))
    story.append(Paragraph(result.get('summary',''), body))
    story.append(Spacer(1, 8))

    # Metrics table
    m = result.get('metrics', {})
    story.append(Paragraph("Métricas clave", h2))
    tdata = [
        ['Crecimiento ingresos', m.get('revenue_growth','—'), 'Margen EBITDA', m.get('ebitda_margin','—')],
        ['DFN / EBITDA',         m.get('net_debt_ebitda','—'), 'Calidad ingresos', m.get('revenue_quality','—')],
    ]
    t = Table(tdata, colWidths=[4*cm, 4*cm, 4*cm, 4*cm])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#1a1e27')),
        ('TEXTCOLOR',  (0,0), (-1,-1), light),
        ('TEXTCOLOR',  (1,0), (1,-1), gold),
        ('TEXTCOLOR',  (3,0), (3,-1), gold),
        ('FONTNAME',   (0,0), (-1,-1), 'Helvetica'),
        ('FONTSIZE',   (0,0), (-1,-1), 9),
        ('GRID',       (0,0), (-1,-1), 0.3, colors.HexColor('#252a36')),
        ('PADDING',    (0,0), (-1,-1), 8),
    ]))
    story.append(t)

    # Flags
    story.append(Paragraph("Red flags detectados", h2))
    sev_colors = {'ALTA': red_c, 'MEDIA': amb_c, 'BAJA': grn_c}

    for i, flag in enumerate(result.get('flags', []), 1):
        sev = flag.get('severity','MEDIA')
        sc  = sev_colors.get(sev, amb_c)
        story.append(Paragraph(
            f'<font color="#{sc.hexval()[2:]}">■</font> &nbsp;<b>{flag.get("title","")}</b> &nbsp;<font color="#{sc.hexval()[2:]}">[{sev}]</font>',
            ParagraphStyle('ft', fontSize=11, textColor=light, fontName='Helvetica', spaceAfter=4, spaceBefore=10)
        ))
        story.append(Paragraph(flag.get('finding',''), body))
        story.append(Paragraph(f"Evidencia: {flag.get('evidence','')}", evid))
        story.append(Paragraph(f"Pregunta management: {flag.get('question','')}", small))
        if i < len(result.get('flags',[])):
            story.append(HRFlowable(width='100%', thickness=0.3, color=colors.HexColor('#252a36'), spaceAfter=4))

    doc.build(story)


# ── INIT ──────────────────────────────────────────────────────────────

with app.app_context():
    db.create_all()

if __name__ == '__main__':
    print("\n  DD Engine API — http://localhost:8000\n")
    app.run(debug=False, port=8000)
