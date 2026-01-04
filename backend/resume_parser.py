import os
from pypdf import PdfReader
from emergentintegrations.llm.chat import LlmChat, UserMessage
from dotenv import load_dotenv
import json

load_dotenv()

EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY')

async def parse_resume_with_ai(file_path: str) -> dict:
    try:
        reader = PdfReader(file_path)
        text = ""
        for page in reader.pages:
            text += page.extract_text()
        
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"resume_parse_{os.path.basename(file_path)}",
            system_message="You are an expert resume parser. Extract structured information from resumes."
        ).with_model("openai", "gpt-5.2")
        
        prompt = f"""Parse the following resume and extract:
1. List of technical skills (programming languages, frameworks, tools)
2. Years of experience (estimate from work history)
3. Education (highest degree)

Resume text:
{text[:4000]}

Respond ONLY with valid JSON in this exact format:
{{
  "skills": ["skill1", "skill2", ...],
  "experience_years": 3,
  "education": "Bachelor's in Computer Science"
}}"""
        
        response = await chat.send_message(UserMessage(text=prompt))
        
        try:
            parsed_data = json.loads(response)
        except:
            start = response.find('{')
            end = response.rfind('}') + 1
            if start != -1 and end > start:
                parsed_data = json.loads(response[start:end])
            else:
                parsed_data = {
                    "skills": [],
                    "experience_years": 0,
                    "education": ""
                }
        
        return {
            "text": text,
            "skills": parsed_data.get("skills", []),
            "experience_years": parsed_data.get("experience_years", 0),
            "education": parsed_data.get("education", "")
        }
    
    except Exception as e:
        print(f"Error parsing resume: {e}")
        return {
            "text": "",
            "skills": [],
            "experience_years": 0,
            "education": ""
        }