const fileInput = document.querySelector('#recording');
const start = document.querySelector('#transcribe');
const stop = document.querySelector('#stop');
const output = document.querySelector('#transcript');
const save = document.querySelector('#save-transcript');
const status = document.querySelector('#transcription-status');
let worker;
let currentRun = 0;

function setBusy(busy) {
  fileInput.disabled = busy;
  start.disabled = busy || !fileInput.files.length;
  stop.hidden = !busy;
}

fileInput.addEventListener('change', () => setBusy(false));
output.addEventListener('input', () => { save.disabled = !output.value.trim(); });

start.addEventListener('click', async () => {
  const file = fileInput.files[0];
  if (!file) return;
  const run = ++currentRun;
  setBusy(true);
  status.textContent = 'Reading audio…';
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) throw new Error('Audio decoding is unavailable in this browser.');
    const context = new AudioContextClass({ sampleRate: 16000 });
    let audio;
    try {
      audio = await context.decodeAudioData(await file.arrayBuffer());
    } finally {
      await context.close();
    }
    if (currentRun !== run) return;
    const samples = new Float32Array(audio.length);
    for (let channel = 0; channel < audio.numberOfChannels; channel++) {
      const values = audio.getChannelData(channel);
      for (let i = 0; i < samples.length; i++) samples[i] += values[i] / audio.numberOfChannels;
    }
    worker ||= new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    worker.onerror = () => {
      worker.terminate();
      worker = undefined;
      status.textContent = 'The transcription engine could not load. Try again.';
      setBusy(false);
    };
    worker.onmessage = ({ data }) => {
      if (data.status === 'download') status.textContent = `Downloading model assets… ${data.progress}% of current file`;
      else if (data.status === 'processing') status.textContent = 'Transcribing audio…';
      else if (data.status === 'complete') {
        output.value = data.text;
        save.disabled = !data.text;
        status.textContent = data.text ? 'Transcription complete.' : 'No speech detected.';
        setBusy(false);
      } else if (data.status === 'error') {
        status.textContent = 'Transcription failed. ' + data.message;
        setBusy(false);
      }
    };
    status.textContent = 'Loading speech model…';
    worker.postMessage(samples, [samples.buffer]);
  } catch (error) {
    if (currentRun !== run) return;
    status.textContent = 'Could not read the audio. Try a WAV or MP3 file supported by your browser.';
    setBusy(false);
  }
});

stop.addEventListener('click', () => {
  currentRun++;
  worker?.terminate();
  worker = undefined;
  status.textContent = 'Transcription cancelled.';
  setBusy(false);
});

save.addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([output.value], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'transcript.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
