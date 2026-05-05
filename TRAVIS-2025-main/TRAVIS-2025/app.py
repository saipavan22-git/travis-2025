from flask import Flask, request, jsonify
from flask_cors import CORS
import os
import pandas as pd
import sqlite3
import numpy as np
from sentence_transformers import SentenceTransformer, util
from deep_translator import GoogleTranslator
from langdetect import detect
import whisper
import pyaudio
import wave
import pyttsx3
import torch

# --- INIT APP ---
app = Flask(__name__)
CORS(app)

# --- LOAD MODELS ONCE ---
semantic_model = SentenceTransformer('all-MiniLM-L6-v2')
translator = GoogleTranslator(source='auto', target='en')
engine = pyttsx3.init()
engine.setProperty("rate", 150)
engine.setProperty("volume", 1.0)
whisper_model = whisper.load_model("base")

# --- GLOBALS ---
OUTPUT_WAV = "output.wav"
df = pd.read_csv("backend/Banking.csv")
questions = df['question'].tolist()
answers = df['answer'].tolist()
question_embeddings = semantic_model.encode(questions, convert_to_tensor=True)

# --- HELPERS ---
def run_query(query, params=(), db_path='transactions.db'):
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    cursor.execute(query, params)
    results = cursor.fetchall()
    conn.commit()
    conn.close()
    return results

def detect_language(text):
    try:
        return detect(text)
    except:
        return 'en'

def translate_text(text, source='auto', target='en'):
    return GoogleTranslator(source=source, target=target).translate(text)

def get_best_answer(user_query, source_lang='auto', top_k=1):
    translated_query = translate_text(user_query, source=source_lang, target='en')
    query_embedding = semantic_model.encode([translated_query], convert_to_tensor=True)
    similarities = util.cos_sim(query_embedding, question_embeddings)[0].cpu().numpy()
    top_idx = np.argsort(similarities)[::-1][:top_k]
    result_row = df.iloc[top_idx[0]]
    translated_answer = translate_text(result_row['answer'], source='en', target=source_lang)
    return {
        "original_question": user_query,
        "matched_dataset_question": result_row['question'],
        "translated_answer": translated_answer
    }

def speak_text(text):
    engine.save_to_file(text, 'output.mp3')
    engine.runAndWait()

def record_audio(file_path, duration=5):
    chunk = 1024
    format = pyaudio.paInt16
    channels = 1
    rate = 44100
    p = pyaudio.PyAudio()
    stream = p.open(format=format, channels=channels, rate=rate, input=True, frames_per_buffer=chunk)
    frames = []
    for _ in range(0, int(rate / chunk * duration)):
        data = stream.read(chunk)
        frames.append(data)
    stream.stop_stream()
    stream.close()
    p.terminate()
    wf = wave.open(file_path, 'wb')
    wf.setnchannels(channels)
    wf.setsampwidth(p.get_sample_size(format))
    wf.setframerate(rate)
    wf.writeframes(b''.join(frames))
    wf.close()

def transcribe_with_whisper(file_path):
    result = whisper_model.transcribe(file_path)
    return result["text"]

# --- TRANSACTION QUERIES ---
from backend.credit_agent import handle_credit_query
from backend.debit_agent import handle_debit_query
from backend.language import translate_text

class OrchestratorAgent:
    transactional_phrases = [
        "transaction", "statement", "history", "spending", "debit", "credit", "account activity"
    ]

    def is_transactional(self, query, lang='auto'):
        translated = translate_text(query, source=lang, target='en').lower()
        return any(p in translated for p in self.transactional_phrases)

    def orchestrate_transaction(self, query, lang='auto', customer_id=None, transaction_month=None):
        translated = translate_text(query, source=lang, target='en').lower()
        if "debit" in translated:
            return handle_debit_query(customer_id, transaction_month)
        elif "credit" in translated:
            return handle_credit_query(customer_id, transaction_month)
        else:
            return translate_text("Please specify whether you mean debit or credit transactions.", source='en', target=lang)

orchestrator_agent = OrchestratorAgent()

# --- ROUTES ---

@app.route('/')
def home():
    return "VISTA Bank API is running."

@app.route('/query', methods=['POST'])
def handle_query():
    data = request.get_json(force=True)
    user_query       = data.get('query', '')
    customer_id      = data.get('customer_id')
    transaction_period = data.get('period')
    source_lang      = detect_language(user_query)

    # --- Transactional branch ---
    if orchestrator_agent.is_transactional(user_query, lang=source_lang):
        answer = orchestrator_agent.orchestrate_transaction(
            user_query,
            lang=source_lang,
            customer_id=customer_id,
            transaction_month=transaction_period
        )
        speak_text(answer)
        return jsonify({ 'answer': answer })

    # --- FAQ / semantic branch ---
    result = get_best_answer(user_query, source_lang)
    speak_text(result['translated_answer'])
    return jsonify({
        'answer'             : result['translated_answer'],
        'original_question'  : result['original_question'],
        'matched_question'   : result['matched_dataset_question']
    })


@app.route('/voice', methods=['POST'])
def handle_voice():
    try:
        record_audio(OUTPUT_WAV)
        transcription = transcribe_with_whisper(OUTPUT_WAV)
        if os.path.exists(OUTPUT_WAV): os.remove(OUTPUT_WAV)
        lang = detect_language(transcription)
        result = get_best_answer(transcription, source_lang=lang)
        speak_text(result['translated_answer'])
        return jsonify({
            'transcription': transcription,
            'answer': result['translated_answer'],
            'original_question': result['original_question'],
            'matched_question': result['matched_dataset_question']
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/tts', methods=['POST'])
def tts_route():
    try:
        data = request.get_json(force=True)
        text = data.get('text', '')
        speak_text(text)
        return jsonify({'status': 'ok'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/transactions', methods=['GET'])
def get_transactions():
    try:
        sql = "SELECT * FROM transactions ORDER BY date DESC LIMIT 5"
        rows = run_query(sql)
        return jsonify({'rows': rows})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# --- MAIN ---
if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
