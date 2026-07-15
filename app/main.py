import io
import os
from typing import List
from fastapi import FastAPI, File, UploadFile, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
from pypdf import PdfReader
from docx import Document

from app.legal_engine import generate_chat_response, analyze_legal_document

app = FastAPI(title="Advocate AI - Indian Legal Advisor")

# Enable CORS for frontend flexibility
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Models
class ChatMessage(BaseModel):
    role: str # 'user' or 'model'
    content: str

class ChatRequest(BaseModel):
    messages: List[ChatMessage]
    language: str = "detect"

@app.post("/api/chat")
def chat_endpoint(request: ChatRequest):
    try:
        # Convert Pydantic models to dicts
        history = [{"role": msg.role, "content": msg.content} for msg in request.messages]
        response_text = generate_chat_response(history, request.language)
        return {"response": response_text}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/analyze-document")
async def analyze_document_endpoint(
    file: UploadFile = File(...),
    language: str = Form("detect")
):
    try:
        filename = file.filename.lower()
        contents = await file.read()
        
        # Extract text based on file format
        if filename.endswith(".pdf"):
            try:
                reader = PdfReader(io.BytesIO(contents))
                text = ""
                for page in reader.pages:
                    text += page.extract_text() or ""
            except Exception as e:
                raise HTTPException(status_code=400, detail=f"Failed to parse PDF: {str(e)}")
        elif filename.endswith(".docx"):
            try:
                doc = Document(io.BytesIO(contents))
                text = "\n".join([para.text for para in doc.paragraphs])
            except Exception as e:
                raise HTTPException(status_code=400, detail=f"Failed to parse Word Document: {str(e)}")
        elif filename.endswith(".txt"):
            try:
                text = contents.decode("utf-8", errors="ignore")
            except Exception as e:
                raise HTTPException(status_code=400, detail=f"Failed to parse Text File: {str(e)}")
        else:
            raise HTTPException(status_code=400, detail="Unsupported file format. Please upload .pdf, .docx, or .txt")

        if not text.strip():
            raise HTTPException(status_code=400, detail="The uploaded document appears to be empty or unreadable.")

        # Run Gemma analysis
        analysis_result = analyze_legal_document(text, language)
        return {
            "filename": file.filename,
            "text_length": len(text),
            "analysis": analysis_result
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Serving Static Frontend Files
frontend_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "frontend")

# Ensure frontend directory exists so mounting doesn't fail
os.makedirs(frontend_dir, exist_ok=True)

# Mount frontend files directly at root "/" (this automatically serves index.html, style.css, and app.js)
app.mount("/", StaticFiles(directory=frontend_dir, html=True), name="frontend")
