# 11. Voice input (push-to-talk)

Next to the chat box there is a microphone button. **Press and hold it, speak, release**: the words appear in the message box as text. You read and edit them, then send as usual.

## Privacy

- Your **voice never leaves the computer**. It is recorded into memory only while you hold the button, turned into text by a program running on your machine, and thrown away. It is not saved to disk and not sent anywhere.
- The **text** is different: once you send it, it goes to Claude exactly like text you typed (see the Permissions and Privacy sections of the README).
- The microphone is open only while the button is held. The log never contains what you said, only its length.

## First use: the language model

The first time you press the button in a language, AgentLounge asks to download that language's model (uz 51 MB, ru 46 MB, en 41 MB; 71-107 MB on disk). It comes from `alphacephei.com` (Vosk small models, Apache-2.0), is checked against a fixed checksum and is stored in the app's data folder. It is downloaded **once**. Nothing is downloaded before you agree. You can cancel while it downloads.

## Using it

| You do                                             | What happens                                                                          |
| -------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Hold the button (or focus it and hold Space/Enter) | A level bar and a timer show you are being heard                                      |
| Release                                            | "Turning speech into text…", then the text is inserted at the cursor                  |
| Press **Esc**, or switch to another window         | The recording is thrown away                                                          |
| Tap too briefly (under 0.4 s)                      | Nothing is recognised                                                                 |
| Hold longer than 60 s                              | It stops by itself at 60 s and recognises what was said (a warning shows 10 s before) |

The text comes out **as recognised: lower case, no punctuation**. Check it before sending. Accuracy measured on one speaker reading one sentence: Uzbek about 9% of words wrong, English about 12%, Russian about 15% (so Russian is marked **beta**). Names and code words are often wrong.

## Language

The small `UZ / RU β / EN` selector next to the button sets the language of the voice. Until you pick one it follows the interface language. Russian carries a **β (beta)** badge: expect more mistakes.

## Sending automatically

By default nothing is sent for you. In the `⋯` menu you can turn on **Voice: send the text automatically**. It applies to normal chat messages only, **never** to "Make a plan" messages, and not when the text had to be cut to fit.

## If it does not work

- _"The speech engine is not in this build"_: this build has no speech library (a development build, or a platform other than Linux x86_64).
- _"Microphone access was refused / not found"_: check the system's sound settings.
- _"The model could not be downloaded"_: check the internet, then press the button again.
- Details are in `⋯` → Check → Open log (only short codes, never your words).
