import { env, pipeline } from '/vendor/transcription/transformers.min.js';

env.allowLocalModels = false;
env.backends.onnx.wasm.numThreads = 1;
let recognizer;

self.addEventListener('message', async ({ data: samples }) => {
  try {
    recognizer ||= pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny', {
      revision: '5332fcc35e32a33b86612b9a57a89be7906102b1',
      progress_callback(event) {
        if (event.status === 'progress') {
          self.postMessage({ status: 'download', progress: Math.round(event.progress) });
        }
      },
    });
    const transcribe = await recognizer;
    self.postMessage({ status: 'processing' });
    const result = await transcribe(samples, { chunk_length_s: 30, stride_length_s: 5, task: 'transcribe' });
    self.postMessage({ status: 'complete', text: result.text.trim() });
  } catch (error) {
    recognizer = undefined;
    self.postMessage({ status: 'error', message: error.message });
  }
});
