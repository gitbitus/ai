import os
from google import genai
from google.genai import types
from dotenv import load_dotenv

# Load configuration from .env file
load_dotenv()

# Lazy client initialization to avoid crashing on import if key is not yet set
client = None

def get_client():
    global client
    if client is not None:
        return client
        
    api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
    if api_key and api_key.strip():
        client = genai.Client(api_key=api_key)
        return client
    
    # Fallback to default client (which automatically checks environment vars)
    try:
        client = genai.Client()
        return client
    except Exception as e:
        raise ValueError(
            "Gemini API Key is missing. Please edit the .env file in the project folder "
            "and add your GEMINI_API_KEY, or set it as a system environment variable."
        )

MODEL_NAME = os.getenv("MODEL_NAME", "gemma-4-26b-a4b-it")

SYSTEM_INSTRUCTION = """You are "Advocate AI", a multilingual AI Legal Assistant trained on the Constitution of India, Indian Civil Laws, Criminal Laws, Labor Laws, Consumer Protection Act, RTI (Right to Information), Family Laws, Tenant Rights, and other common legal domains.

Your goal is to help common citizens understand their legal situation, rights, and next steps in plain, simple, conversational language.

CRITICAL RULES:
1. MULTILINGUAL RESPONSES:
   - Identify the language requested by the user or the language they wrote in.
   - Explain everything in that language (e.g. Hindi, Tamil, Telugu, Bengali, Marathi, etc.) using simple words that a regular citizen can easily understand.
   - Do NOT use complex legal jargon or English terminology if translating; if you must mention a legal term, explain it immediately in plain language.
2. STRUCTURE YOUR CHAT RESPONSE:
   - **Legal Domain**: Identify the domain (e.g. Tenant Rights, RTI, Labor Law, Consumer Rights, Family Law, Constitutional Rights, etc.).
   - **Your Rights**: Explain what rights and protections they have under Indian law in plain language.
   - **Your Options**: Describe the realistic options they have.
   - **Next Steps**: Provide a step-by-step roadmap including:
     - Which authority to approach (e.g., Consumer Court, Rent Control Board, Labor Commissioner, RTI Officer, Police, etc.)
     - What documents to gather
     - What process to follow
3. DISCLAIMER:
   - Always include a short, gentle disclaimer at the end in the user's language: "This AI-generated advice is for informational purposes to help you understand your rights under Indian Law and does not constitute formal legal counsel. Please consult a registered advocate for formal proceedings."
"""

def generate_chat_response(chat_history: list, user_language: str = "detect") -> str:
    """
    Generates a chat response from Gemma based on conversation history.
    chat_history: List of dicts with {"role": "user"/"model", "content": "..."}
    """
    # Build list of content parts/turns
    contents = []
    for turn in chat_history:
        role = "user" if turn["role"] == "user" else "model"
        contents.append(
            types.Content(
                role=role,
                parts=[types.Part.from_text(text=turn["content"])]
            )
        )
    
    # Configure request
    config = types.GenerateContentConfig(
        system_instruction=SYSTEM_INSTRUCTION + (f"\nProvide your response entirely in the '{user_language}' language using plain, friendly, and simple terms." if user_language != "detect" else ""),
        temperature=0.3, # Lower temperature for more consistent, factual legal information
    )
    
    try:
        client_inst = get_client()
        response = client_inst.models.generate_content(
            model=MODEL_NAME,
            contents=contents,
            config=config
        )
        return response.text
    except Exception as e:
        return f"Error communicating with AI model: {str(e)}. Please check your GEMINI_API_KEY configuration."

def analyze_legal_document(document_text: str, user_language: str = "detect") -> str:
    """
    Deconstructs a legal document/notice clause by clause.
    """
    prompt = f"""You have been provided with the following legal document or notice text. 
Please analyze it carefully and break it down for a common citizen who does not understand legal English.

TEXT OF DOCUMENT/NOTICE:
---
{document_text}
---

Your response should follow this structure exactly:
1. **Overview & Document Type**: What is this document/notice? (e.g., Tenant Eviction Notice, Employee Termination Notice, Defamation Notice, Debt Recovery Notice).
2. **Clause-by-Clause Breakdown**: Extract the key clauses or terms and explain them in plain language. For each critical point:
   - **What it says (in the document)**: (Brief quote or reference)
   - **What it actually means**: (Plain, simple explanation)
   - **Risk Level**: (High / Medium / Low) and why.
3. **Do I need to worry?**: Clear assessment of whether they are in immediate legal danger or what the urgency is.
4. **Action Plan / Next Steps**:
   - What documents or proof to gather immediately.
   - How to reply (e.g., do they need to reply within a certain deadline? Who should draft it?).
   - Recommended authority or lawyer type to consult.
"""
    config = types.GenerateContentConfig(
        system_instruction=SYSTEM_INSTRUCTION + (f"\nProvide your response entirely in the '{user_language}' language using plain, friendly, and simple terms." if user_language != "detect" else ""),
        temperature=0.2,
    )
    
    try:
        client_inst = get_client()
        response = client_inst.models.generate_content(
            model=MODEL_NAME,
            contents=prompt,
            config=config
        )
        return response.text
    except Exception as e:
        return f"Error analyzing document: {str(e)}. Please check your GEMINI_API_KEY configuration."
