import whisper
import pyaudio
import wave
import os

# Settings
OUTPUT_WAV = "output.wav"
RECORD_SECONDS = 5 
SAMPLE_RATE = 16000
CHUNK = 1024
FORMAT = pyaudio.paInt16
CHANNELS = 1

def record_audio(filename):
    p = pyaudio.PyAudio()
    stream = p.open(format=FORMAT,
                    channels=CHANNELS,
                    rate=SAMPLE_RATE,
                    input=True,
                    frames_per_buffer=CHUNK)

    print("🎤 Recording...")
    frames = []

    for _ in range(0, int(SAMPLE_RATE / CHUNK * RECORD_SECONDS)):
        data = stream.read(CHUNK)
        frames.append(data)

    print("✅ Recording done.")

    stream.stop_stream()
    stream.close()
    p.terminate()

    wf = wave.open(filename, 'wb')
    wf.setnchannels(CHANNELS)
    wf.setsampwidth(p.get_sample_size(FORMAT))
    wf.setframerate(SAMPLE_RATE)
    wf.writeframes(b''.join(frames))
    wf.close()

def transcribe_with_whisper(filename):
    print("Loading Whisper model...")
    model = whisper.load_model("base")  
    print(" Transcribing...")
    result = model.transcribe(filename)
    print(" Transcription:", result["text"])

if __name__ == "__main__":
    record_audio(OUTPUT_WAV)
    transcribe_with_whisper(OUTPUT_WAV)

    if os.path.exists(OUTPUT_WAV):
        os.remove(OUTPUT_WAV)
