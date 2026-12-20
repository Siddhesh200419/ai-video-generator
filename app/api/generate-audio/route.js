import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { geminiAudioToWav } from "@/lib/pcmToWav";
import { buildSpeechPart, resolveVoice, resolveLanguageCode } from "@/lib/voiceDirection";
import { requireUser, authErrorResponse } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { CREDITS_PER_VIDEO, hasVideoCredit } from "@/lib/creditPolicy";
import {
  ALLOWED_AUDIO_MODELS,
  validateScriptText,
  validateVoice,
} from "@/lib/validation";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

/**
 * Full-script TTS for occasional dev checks.
 * Disabled in production unless ENABLE_DIRECT_AUDIO=true so unbilled requests
 * cannot drain Gemini TTS quota. Voice picker previews use static samples.
 */
export async function POST(req) {
  if (
    process.env.NODE_ENV === "production" &&
    process.env.ENABLE_DIRECT_AUDIO !== "true"
  ) {
    return NextResponse.json(
      { error: "Direct audio generation is disabled." },
      { status: 403 },
    );
  }

  let user;
  try {
    user = await requireUser(req);
  } catch (error) {
    return authErrorResponse(error);
  }

  if (!hasVideoCredit(user.credits)) {
    return NextResponse.json(
      {
        error: `You need at least ${CREDITS_PER_VIDEO} credit to generate audio.`,
        code: "INSUFFICIENT_CREDITS",
      },
      { status: 402 },
    );
  }

  const limited = await rateLimit(user.id, "generate");
  if (limited) return limited;

  try {
    const body = await req.json();
    const { script, voice, language, model = "gemini-3.8-flash-tts" } = body || {};

    const scriptCheck = validateScriptText(script);
    if (!scriptCheck.ok) {
      return NextResponse.json({ error: scriptCheck.error }, { status: 400 });
    }

    if (voice !== undefined && voice !== null && voice !== "") {
      const voiceCheck = validateVoice(voice);
      if (!voiceCheck.ok) {
        return NextResponse.json({ error: voiceCheck.error }, { status: 400 });
      }
    }

    const resolvedModel = model || "gemini-3.8-flash-tts";
    if (!ALLOWED_AUDIO_MODELS.has(resolvedModel)) {
      return NextResponse.json({ error: "Unsupported audio model." }, { status: 400 });
    }

    const generativeModel = genAI.getGenerativeModel(
      { model: resolvedModel },
      { apiVersion: "v1beta" },
    );

    const languageCode = resolveLanguageCode(language);

    const result = await generativeModel.generateContent({
      contents: [
        { role: "user", parts: [buildSpeechPart(scriptCheck.value, voice, language)] },
      ],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          ...(languageCode ? { languageCode } : {}),
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: resolveVoice(voice) },
          },
        },
      },
    });

    const response = result.response;
    const audioPart = response.candidates?.[0]?.content?.parts?.find(
      (part) => part.inlineData,
    );

    if (audioPart?.inlineData?.data) {
      const wavBuffer = geminiAudioToWav(
        audioPart.inlineData.data,
        audioPart.inlineData.mimeType,
      );
      return NextResponse.json({
        audioUrl: `data:audio/wav;base64,${wavBuffer.toString("base64")}`,
      });
    }

    console.error("Gemini response did not contain audio data.");
    return NextResponse.json(
      { error: "Model did not return audio data." },
      { status: 400 },
    );
  } catch (error) {
    console.error("Audio generation error:", error);
    return NextResponse.json(
      {
        error: "Audio generation failed.",
        details:
          process.env.NODE_ENV === "development" ? error.message : undefined,
      },
      { status: 500 },
    );
  }
}
