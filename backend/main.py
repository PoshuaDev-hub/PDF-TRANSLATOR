from fastapi import FastAPI, File, UploadFile, Form, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from services.pdf_translator import translate_pdf
import io
import uuid
import threading
from fastapi.responses import StreamingResponse

app = FastAPI(title="PDF Translator API")

# Configurar CORS para permitir peticiones desde la app frontend en Vite
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Diccionario en memoria para almacenar el estado de los trabajos de traducción
# Formato: { job_id: {"status": "processing" | "completed" | "error", "progress": int, "eta": int, "result": bytes | None, "error_msg": str} }
jobs_db = {}
jobs_lock = threading.Lock()

def process_translation_job(job_id: str, file_bytes: bytes, source_lang: str, target_lang: str):
    def progress_callback(processed: int, total: int):
        with jobs_lock:
            # Calcular Tiempo Estimado (1 segundo por cada bloque restante)
            remaining = total - processed
            eta = remaining * 1 # 1 segundo de retraso preventivo del pdf_translator
            progress_pct = int((processed / total) * 100) if total > 0 else 100
            
            jobs_db[job_id]["progress"] = progress_pct
            jobs_db[job_id]["eta"] = eta

    try:
        translated_pdf_bytes = translate_pdf(file_bytes, source_lang, target_lang, progress_callback)
        with jobs_lock:
            jobs_db[job_id]["status"] = "completed"
            jobs_db[job_id]["result"] = translated_pdf_bytes
            jobs_db[job_id]["progress"] = 100
            jobs_db[job_id]["eta"] = 0
    except Exception as e:
        with jobs_lock:
            jobs_db[job_id]["status"] = "error"
            jobs_db[job_id]["error_msg"] = str(e)

@app.post("/api/translate")
async def translate_endpoint(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    source_lang: str = Form("auto"),
    target_lang: str = Form("es")
):
    if not file.filename.endswith(".pdf"):
        raise HTTPException(status_code=400, detail="El archivo proporcionado no es un PDF válido.")
    
    file_bytes = await file.read()
    
    # Crear un ID único para el trabajo
    job_id = str(uuid.uuid4())
    filename = file.filename
    
    with jobs_lock:
        jobs_db[job_id] = {
            "status": "processing",
            "progress": 0,
            "eta": 0,
            "result": None,
            "filename": filename,
            "error_msg": None
        }
    
    # Iniciar la tarea de traducción en segundo plano (Background Task)
    background_tasks.add_task(process_translation_job, job_id, file_bytes, source_lang, target_lang)
    
    return {"job_id": job_id}

@app.get("/api/status/{job_id}")
async def get_status(job_id: str):
    with jobs_lock:
        job = jobs_db.get(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="Job no encontrado.")
        
        # No enviar el archivo completo (bytes) en la verificación de estado por rendimiento
        return {
            "status": job["status"],
            "progress": job["progress"],
            "eta": job["eta"],
            "error_msg": job.get("error_msg")
        }

@app.get("/api/download/{job_id}")
async def download_result(job_id: str):
    with jobs_lock:
        job = jobs_db.get(job_id)
        
    if not job:
        raise HTTPException(status_code=404, detail="Job no encontrado.")
    if job["status"] != "completed" or not job["result"]:
        raise HTTPException(status_code=400, detail="El trabajo aún no se ha completado.")
        
    return StreamingResponse(
        io.BytesIO(job["result"]), 
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=translated_{job['filename']}"}
    )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
