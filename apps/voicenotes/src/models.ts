/** Whisper models offered, the files each backend loads, and the languages Whisper knows. */

export type Size = 'tiny' | 'base';
export type Backend = 'webgpu' | 'wasm';

export const SIZES: { id: Size; label: string; note: string }[] = [
  { id: 'tiny', label: 'Tiny', note: 'Fastest. Good for clear speech.' },
  { id: 'base', label: 'Base', note: 'Slower, noticeably more accurate.' },
];

/** Hugging Face repo id, e.g. onnx-community/whisper-base.en */
export function modelId(size: Size, englishOnly: boolean): string {
  return `onnx-community/whisper-${size}${englishOnly ? '.en' : ''}`;
}

export function modelLabel(id: string): string {
  const m = /whisper-(\w+?)(\.en)?$/.exec(id);
  if (!m) return id;
  return `Whisper ${m[1]}${m[2] ? ' (English)' : ''}`;
}

/**
 * Per-backend precision. On WebGPU the encoder runs in fp32 (fp16 needs shader-f16 and loses
 * accuracy) and the decoder in 4-bit; on the CPU (WASM) both are 8-bit, which is much smaller.
 */
export type Dtype = 'fp32' | 'fp16' | 'q8' | 'q4';
export const DTYPES: Record<Backend, { encoder_model: Dtype; decoder_model_merged: Dtype }> = {
  webgpu: { encoder_model: 'fp32', decoder_model_merged: 'q4' },
  wasm: { encoder_model: 'q8', decoder_model_merged: 'q8' },
};

/** Download size in MB, from the onnx-community repos (the .en and multilingual files are the same size). Includes ~3 MB of tokenizer files. */
const MB: Record<Size, Record<Backend, number>> = {
  tiny: { wasm: 44, webgpu: 123 },
  base: { wasm: 80, webgpu: 209 },
};

export function downloadMB(size: Size, backend: Backend): number {
  return MB[size][backend];
}

/** Whisper's languages: [code, name]. Names are what the tokenizer accepts too. */
export const LANGUAGES: [string, string][] = [
  ['af', 'Afrikaans'], ['sq', 'Albanian'], ['am', 'Amharic'], ['ar', 'Arabic'], ['hy', 'Armenian'], ['as', 'Assamese'],
  ['az', 'Azerbaijani'], ['ba', 'Bashkir'], ['eu', 'Basque'], ['be', 'Belarusian'], ['bn', 'Bengali'], ['bs', 'Bosnian'],
  ['br', 'Breton'], ['bg', 'Bulgarian'], ['my', 'Burmese'], ['ca', 'Catalan'], ['zh', 'Chinese'], ['hr', 'Croatian'],
  ['cs', 'Czech'], ['da', 'Danish'], ['nl', 'Dutch'], ['en', 'English'], ['et', 'Estonian'], ['fo', 'Faroese'],
  ['fi', 'Finnish'], ['fr', 'French'], ['gl', 'Galician'], ['ka', 'Georgian'], ['de', 'German'], ['el', 'Greek'],
  ['gu', 'Gujarati'], ['ht', 'Haitian Creole'], ['ha', 'Hausa'], ['haw', 'Hawaiian'], ['he', 'Hebrew'], ['hi', 'Hindi'],
  ['hu', 'Hungarian'], ['is', 'Icelandic'], ['id', 'Indonesian'], ['it', 'Italian'], ['ja', 'Japanese'], ['jw', 'Javanese'],
  ['kn', 'Kannada'], ['kk', 'Kazakh'], ['km', 'Khmer'], ['ko', 'Korean'], ['lo', 'Lao'], ['la', 'Latin'],
  ['lv', 'Latvian'], ['ln', 'Lingala'], ['lt', 'Lithuanian'], ['lb', 'Luxembourgish'], ['mk', 'Macedonian'], ['mg', 'Malagasy'],
  ['ms', 'Malay'], ['ml', 'Malayalam'], ['mt', 'Maltese'], ['mi', 'Maori'], ['mr', 'Marathi'], ['mn', 'Mongolian'],
  ['ne', 'Nepali'], ['no', 'Norwegian'], ['nn', 'Nynorsk'], ['oc', 'Occitan'], ['ps', 'Pashto'], ['fa', 'Persian'],
  ['pl', 'Polish'], ['pt', 'Portuguese'], ['pa', 'Punjabi'], ['ro', 'Romanian'], ['ru', 'Russian'], ['sa', 'Sanskrit'],
  ['sr', 'Serbian'], ['sn', 'Shona'], ['sd', 'Sindhi'], ['si', 'Sinhala'], ['sk', 'Slovak'], ['sl', 'Slovenian'],
  ['so', 'Somali'], ['es', 'Spanish'], ['su', 'Sundanese'], ['sw', 'Swahili'], ['sv', 'Swedish'], ['tl', 'Tagalog'],
  ['tg', 'Tajik'], ['ta', 'Tamil'], ['tt', 'Tatar'], ['te', 'Telugu'], ['th', 'Thai'], ['bo', 'Tibetan'],
  ['tr', 'Turkish'], ['tk', 'Turkmen'], ['uk', 'Ukrainian'], ['ur', 'Urdu'], ['uz', 'Uzbek'], ['vi', 'Vietnamese'],
  ['cy', 'Welsh'], ['yi', 'Yiddish'], ['yo', 'Yoruba'],
];

export function languageName(code: string): string {
  return LANGUAGES.find(([c]) => c === code)?.[1] ?? code;
}

/** The browser's language as a Whisper code ("de-AT" → "de"), English if Whisper doesn't know it. */
export function defaultLanguage(nav: string | undefined): string {
  let code = (nav ?? 'en').toLowerCase().split('-')[0];
  if (code === 'nb') code = 'no';
  if (code === 'fil') code = 'tl';
  return LANGUAGES.some(([c]) => c === code) ? code : 'en';
}
