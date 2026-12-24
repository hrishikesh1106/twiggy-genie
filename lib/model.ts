import { google } from "@ai-sdk/google";
import { wrapLanguageModel } from "ai";

const PRIMARY = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";
const BACKUP = PRIMARY === "gemini-3.1-flash-lite" ? "gemini-3.5-flash-lite" : "gemini-3.1-flash-lite";

type Model = Extract<Parameters<typeof wrapLanguageModel>[0]["model"], { specificationVersion: "v4" }>;

// If the first model is out of quota or busy, the same request goes to the second one
export function withBackup(primary: Model, backup: Model) {
  return wrapLanguageModel({
    model: primary,
    middleware: {
      specificationVersion: "v4",
      wrapStream: async ({ doStream, params }) => {
        try {
          const result = await doStream();
          // Some errors arrive as the first item of the stream, so look before passing it on
          const [peek, pass] = result.stream.tee();
          const reader = peek.getReader();
          let part = (await reader.read()).value;
          while (part && (part.type === "stream-start" || part.type === "response-metadata")) part = (await reader.read()).value;
          void reader.cancel();
          if (part?.type !== "error") return { ...result, stream: pass };
          void pass.cancel();
          console.warn("Model failed, using backup:", part.error);
        } catch (error) {
          console.warn("Model failed, using backup:", error);
        }
        return backup.doStream(params);
      },
    },
  });
}

export const geminiWithBackup = () => withBackup(google(PRIMARY), google(BACKUP));
