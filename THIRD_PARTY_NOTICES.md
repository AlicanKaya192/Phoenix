# Third-party notices

Parts of Phoenix were written after the source of other projects. What came from each is named here and in the file that holds it.

## Opensky

<https://github.com/saadkamal/opensky>, read at commit `cd7a42fbcec160da5ec389bbd5d0257eb46ffa70`.

- `apps/desktop/src/isaret/yer.ts`: where a frame and the words of a mark stand on the screen, after `app/overlay.js` and `app/label.js`.
- `crates/phoenix-ear/src/speech.rs`: how speech is told from the sounds of a room, after `app/speech.js`.

> MIT License
>
> Copyright (c) 2026 Saad Kamal and Opensky contributors
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

## whisper.cpp and ggml

<https://github.com/ggml-org/whisper.cpp>, version 1.8.3. The part that is needed stands unchanged in `crates/phoenix-ear/whisper.cpp`, with its own `LICENSE`, and is built into `phoenix-ear`.

> MIT License
>
> Copyright (c) 2023-2024 The ggml authors
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

## Whisper

<https://github.com/openai/whisper>, MIT, copyright (c) 2022 OpenAI. After its `whisper/audio.py` and `whisper/decoding.py`:

- `crates/phoenix-ear/src/picture.rs`: what the model sees of a sound.
- `crates/phoenix-ear/src/scribe.rs`: in which order its models are asked, and which of its words are none.

The permission notice is the one above.

## Supertonic

<https://github.com/supertone-inc/supertonic>.

- `crates/phoenix-voice/src/voice.rs`: in which order its models are asked and with what, after `rust/src/helper.rs`.

> MIT License
>
> Copyright (c) 2025 Supertone Inc.
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

## EMA Lightning

<https://huggingface.co/canberkkkkkk/ema-lightning>, turned into ONNX in <https://huggingface.co/ozcancelik/ema-lightning-onnx>.

- `crates/phoenix-voice/src/turkish.rs` and `timeline.rs`: in which order its models are asked and with what, after `web/tts.js`. Written anew in Rust.

Licensed under the Apache License, Version 2.0, <http://www.apache.org/licenses/LICENSE-2.0>.

# Marks

The marks of Claude (Anthropic), OpenAI, which stands for Codex, and Gemini (Google) in `apps/desktop/src/ortak/logoYollari.ts` belong to their owners. Phoenix shows them only to say which agent is meant; it is not made, sponsored or endorsed by those companies, and the MIT notices above do not cover the marks.

# Models

The larger of Phoenix's installers for Windows brings these, unchanged. Without it Phoenix fetches them from huggingface.co once the user asks for it. They stay on the user's computer either way. What only a graphics card needs is always fetched.

- Whisper `base` and `large-v3-turbo` of OpenAI, as `ggerganov/whisper.cpp` offers them, and for a graphics card as `onnx-community/whisper-large-v3-turbo` does: MIT, copyright (c) 2022 OpenAI, with the permission notice above.
- Supertonic 3 of Supertone Inc.: code under MIT, the models under the BigScience Open RAIL-M license, which stands in `licenses/supertonic-3.txt`. It allows use and passing on, also commercially, but not for what its Attachment A names, such as passing somebody else's voice off as real. Who hears the voice has to be able to know that a machine made it; Phoenix says so where the voice is chosen.
- EMA Lightning of canberkkkkkk, as `ozcancelik/ema-lightning-onnx` offers it in ONNX: Apache License, Version 2.0, in `licenses/apache-2.0.txt`, with its notice in `licenses/ema-lightning-NOTICE.txt`. It says Turkish. Its voice was designed by a machine and is nobody's.
- MeloTTS of MyShell.ai for Chinese, as `csukuangfj/vits-melo-tts-zh_en` offers it in ONNX: MIT, copyright (c) 2024 MyShell.ai, in `licenses/melotts-zh.txt`. No installer brings it; Phoenix fetches it once the user picks Chinese for the voice and asks for it.

# Music

- The introduction film in `docs/video` plays a part of "Dimension" by Creo, from the [Free Music Archive](https://freemusicarchive.org/music/Creo/Dimension/Dimension), under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). It was cut, made quieter under the voices and faded out, and the film's own sounds were added.

# Services

- Weather data by [Open-Meteo.com](https://open-meteo.com/). Phoenix asks it once the user asks for the weather aloud, and sends the name of the place, the day and where the place is.
