import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ─── Mock external modules ───

vi.mock("ai", () => ({
  generateText: vi.fn(),
  generateObject: vi.fn(),
  embed: vi.fn(),
}));

vi.mock("ollama-ai-provider", () => ({
  createOllama: vi.fn(),
}));

vi.mock("@elizaos/core", () => ({
  ModelType: {
    TEXT_EMBEDDING: "TEXT_EMBEDDING",
    TEXT_SMALL: "TEXT_SMALL",
    TEXT_LARGE: "TEXT_LARGE",
    OBJECT_SMALL: "OBJECT_SMALL",
    OBJECT_LARGE: "OBJECT_LARGE",
  },
  logger: {
    error: vi.fn(),
    log: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
  },
}));

import type { GenerateTextParams, IAgentRuntime, ObjectGenerationParams } from "@elizaos/core";
import { embed, generateObject, generateText } from "ai";
import { createOllama } from "ollama-ai-provider";
import { ensureModelAvailable } from "../models/availability";
import { handleTextEmbedding } from "../models/embedding";
import { handleObjectLarge, handleObjectSmall } from "../models/object";
import { handleTextLarge, handleTextSmall } from "../models/text";
import { ollamaPlugin } from "../plugin.js";
import {
  DEFAULT_EMBEDDING_MODEL,
  DEFAULT_LARGE_MODEL,
  DEFAULT_OLLAMA_URL,
  DEFAULT_SMALL_MODEL,
  getApiBase,
  getBaseURL,
  getEmbeddingModel,
  getLargeModel,
  getSmallModel,
} from "../utils/config";

// ─── Type aliases for mock return values ───

type GenerateTextReturn = Awaited<ReturnType<typeof generateText>>;
type GenerateObjectReturn = Awaited<ReturnType<typeof generateObject>>;
type EmbedReturn = Awaited<ReturnType<typeof embed>>;

// ─── Mock helpers ───

function createMockRuntime(
  settings: Record<string, string | null> = {},
  fetchFn: ReturnType<typeof vi.fn> | null = null
): IAgentRuntime {
  return {
    getSetting: vi.fn((key: string) => settings[key] ?? null),
    fetch: fetchFn,
    character: { system: "test system", name: "test" },
  } as IAgentRuntime;
}

function setupOllamaMocks(): void {
  const mockLanguageModel = { modelId: "test-model", specificationVersion: "v1" };
  const mockEmbeddingModel = { modelId: "test-embed", specificationVersion: "v1" };

  const ollamaInstance = Object.assign(vi.fn().mockReturnValue(mockLanguageModel), {
    embedding: vi.fn().mockReturnValue(mockEmbeddingModel),
  });

  vi.mocked(createOllama).mockReturnValue(ollamaInstance as ReturnType<typeof createOllama>);
}

// ─── Tests ───

describe("Ollama Plugin", () => {
  // ─── Existing: Plugin metadata ───
  describe("Plugin metadata", () => {
    it("should have correct name", () => {
      expect(ollamaPlugin.name).toBe("ollama");
    });

    it("should have description", () => {
      expect(ollamaPlugin.description).toBeDefined();
      expect(ollamaPlugin.description).toContain("Ollama");
    });

    it("should have init function", () => {
      expect(ollamaPlugin.init).toBeDefined();
      expect(typeof ollamaPlugin.init).toBe("function");
    });

    it("should have config defined", () => {
      expect(ollamaPlugin.config).toBeDefined();
    });
  });

  // ─── Existing: Config properties ───
  describe("Config properties", () => {
    it("should have OLLAMA_API_ENDPOINT config", () => {
      expect("OLLAMA_API_ENDPOINT" in (ollamaPlugin.config ?? {})).toBe(true);
    });

    it("should have model config options", () => {
      const config = ollamaPlugin.config ?? {};
      expect("OLLAMA_SMALL_MODEL" in config).toBe(true);
      expect("OLLAMA_LARGE_MODEL" in config).toBe(true);
      expect("OLLAMA_EMBEDDING_MODEL" in config).toBe(true);
    });
  });

  // ─── Existing: Model handler structure ───
  describe("Model handlers", () => {
    it("should have models object defined", () => {
      expect(ollamaPlugin.models).toBeDefined();
    });

    it("should have TEXT_EMBEDDING model handler", () => {
      expect(ollamaPlugin.models?.TEXT_EMBEDDING).toBeDefined();
      expect(typeof ollamaPlugin.models?.TEXT_EMBEDDING).toBe("function");
    });

    it("should have TEXT_SMALL model handler", () => {
      expect(ollamaPlugin.models?.TEXT_SMALL).toBeDefined();
      expect(typeof ollamaPlugin.models?.TEXT_SMALL).toBe("function");
    });

    it("should have TEXT_LARGE model handler", () => {
      expect(ollamaPlugin.models?.TEXT_LARGE).toBeDefined();
      expect(typeof ollamaPlugin.models?.TEXT_LARGE).toBe("function");
    });

    it("should have OBJECT_SMALL model handler", () => {
      expect(ollamaPlugin.models?.OBJECT_SMALL).toBeDefined();
      expect(typeof ollamaPlugin.models?.OBJECT_SMALL).toBe("function");
    });

    it("should have OBJECT_LARGE model handler", () => {
      expect(ollamaPlugin.models?.OBJECT_LARGE).toBeDefined();
      expect(typeof ollamaPlugin.models?.OBJECT_LARGE).toBe("function");
    });
  });

  // ─── Existing: Plugin inline tests ───
  describe("Plugin tests", () => {
    it("should have inline tests defined", () => {
      expect(ollamaPlugin.tests).toBeDefined();
      expect(Array.isArray(ollamaPlugin.tests)).toBe(true);
    });

    it("should have ollama_plugin_tests test suite", () => {
      const testSuite = ollamaPlugin.tests?.find((t) => t.name === "ollama_plugin_tests");
      expect(testSuite).toBeDefined();
    });

    it("should have URL validation test", () => {
      const testSuite = ollamaPlugin.tests?.find((t) => t.name === "ollama_plugin_tests");
      const urlTest = testSuite?.tests.find((t) => t.name === "ollama_test_url_validation");
      expect(urlTest).toBeDefined();
    });

    it("should have text embedding test", () => {
      const testSuite = ollamaPlugin.tests?.find((t) => t.name === "ollama_plugin_tests");
      const embeddingTest = testSuite?.tests.find((t) => t.name === "ollama_test_text_embedding");
      expect(embeddingTest).toBeDefined();
    });
  });

  // ─── New: Config resolution ───
  describe("Config resolution", () => {
    const envKeys = [
      "OLLAMA_API_ENDPOINT",
      "OLLAMA_API_URL",
      "OLLAMA_SMALL_MODEL",
      "OLLAMA_LARGE_MODEL",
      "OLLAMA_EMBEDDING_MODEL",
      "SMALL_MODEL",
      "LARGE_MODEL",
    ];
    const savedEnv: Record<string, string | undefined> = {};

    beforeEach(() => {
      for (const key of envKeys) {
        savedEnv[key] = process.env[key];
        delete process.env[key];
      }
    });

    afterEach(() => {
      for (const key of envKeys) {
        if (savedEnv[key] === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = savedEnv[key];
        }
      }
    });

    it("should return default base URL with /api suffix", () => {
      const runtime = createMockRuntime();
      expect(getBaseURL(runtime)).toBe(`${DEFAULT_OLLAMA_URL}/api`);
    });

    it("should use custom endpoint from runtime settings", () => {
      const runtime = createMockRuntime({ OLLAMA_API_ENDPOINT: "http://myhost:5000" });
      expect(getBaseURL(runtime)).toBe("http://myhost:5000/api");
    });

    it("should preserve endpoint already ending with /api", () => {
      const runtime = createMockRuntime({
        OLLAMA_API_ENDPOINT: "http://myhost:5000/api",
      });
      expect(getBaseURL(runtime)).toBe("http://myhost:5000/api");
    });

    it("should return API base without /api suffix", () => {
      const runtime = createMockRuntime();
      expect(getApiBase(runtime)).toBe(DEFAULT_OLLAMA_URL);
    });

    it("should return default small model", () => {
      const runtime = createMockRuntime();
      expect(getSmallModel(runtime)).toBe(DEFAULT_SMALL_MODEL);
    });

    it("should use custom small model from settings", () => {
      const runtime = createMockRuntime({ OLLAMA_SMALL_MODEL: "llama3:8b" });
      expect(getSmallModel(runtime)).toBe("llama3:8b");
    });

    it("should return default large model", () => {
      const runtime = createMockRuntime();
      expect(getLargeModel(runtime)).toBe(DEFAULT_LARGE_MODEL);
    });

    it("should use custom large model from settings", () => {
      const runtime = createMockRuntime({ OLLAMA_LARGE_MODEL: "llama3:70b" });
      expect(getLargeModel(runtime)).toBe("llama3:70b");
    });

    it("should return default embedding model", () => {
      const runtime = createMockRuntime();
      expect(getEmbeddingModel(runtime)).toBe(DEFAULT_EMBEDDING_MODEL);
    });

    it("should use custom embedding model from settings", () => {
      const runtime = createMockRuntime({
        OLLAMA_EMBEDDING_MODEL: "mxbai-embed-large",
      });
      expect(getEmbeddingModel(runtime)).toBe("mxbai-embed-large");
    });

    it("should fall back to env var when runtime setting is null", () => {
      process.env.OLLAMA_SMALL_MODEL = "env-model:latest";
      const runtime = createMockRuntime();
      expect(getSmallModel(runtime)).toBe("env-model:latest");
    });
  });

  // ─── New: Text generation handlers ───
  describe("Text generation handlers", () => {
    beforeEach(() => {
      vi.clearAllMocks();
      setupOllamaMocks();
    });

    it("should generate text with handleTextSmall", async () => {
      vi.mocked(generateText).mockResolvedValue({
        text: "Small model response",
      } as GenerateTextReturn);
      const mockFetch = vi.fn().mockResolvedValue({ ok: true });
      const runtime = createMockRuntime({}, mockFetch);

      const result = await handleTextSmall(runtime, {
        prompt: "Hello!",
        stopSequences: [],
      } as GenerateTextParams);

      expect(result).toBe("Small model response");
      expect(vi.mocked(createOllama)).toHaveBeenCalled();
      expect(vi.mocked(generateText)).toHaveBeenCalled();
    });

    it("should generate text with handleTextLarge", async () => {
      vi.mocked(generateText).mockResolvedValue({
        text: "Large model response",
      } as GenerateTextReturn);
      const mockFetch = vi.fn().mockResolvedValue({ ok: true });
      const runtime = createMockRuntime({}, mockFetch);

      const result = await handleTextLarge(runtime, {
        prompt: "Complex question",
        stopSequences: [],
      } as GenerateTextParams);

      expect(result).toBe("Large model response");
    });

    it("should return error message on generateText failure", async () => {
      vi.mocked(generateText).mockRejectedValue(new Error("Connection failed"));
      const mockFetch = vi.fn().mockResolvedValue({ ok: true });
      const runtime = createMockRuntime({}, mockFetch);

      const result = await handleTextSmall(runtime, {
        prompt: "test",
        stopSequences: [],
      } as GenerateTextParams);

      expect(result).toBe("Error generating text. Please try again later.");
    });

    it("should configure ollama with correct baseURL", async () => {
      vi.mocked(generateText).mockResolvedValue({
        text: "response",
      } as GenerateTextReturn);
      const mockFetch = vi.fn().mockResolvedValue({ ok: true });
      const runtime = createMockRuntime({ OLLAMA_API_ENDPOINT: "http://custom:9999" }, mockFetch);

      await handleTextSmall(runtime, {
        prompt: "test",
        stopSequences: [],
      } as GenerateTextParams);

      expect(vi.mocked(createOllama)).toHaveBeenCalledWith(
        expect.objectContaining({
          baseURL: "http://custom:9999/api",
        })
      );
    });

    it("should use the correct model for TEXT_SMALL", async () => {
      vi.mocked(generateText).mockResolvedValue({
        text: "ok",
      } as GenerateTextReturn);
      const mockFetch = vi.fn().mockResolvedValue({ ok: true });
      const runtime = createMockRuntime({ OLLAMA_SMALL_MODEL: "phi3:mini" }, mockFetch);

      await handleTextSmall(runtime, {
        prompt: "test",
        stopSequences: [],
      } as GenerateTextParams);

      // The ollama instance (function) should be called with the model name
      const ollamaInstance = vi.mocked(createOllama).mock.results[0]?.value;
      expect(ollamaInstance).toHaveBeenCalledWith("phi3:mini");
    });
  });

  // ─── New: Embedding handler ───
  describe("Embedding handler", () => {
    beforeEach(() => {
      vi.clearAllMocks();
      setupOllamaMocks();
    });

    it("should return embedding array for object input", async () => {
      const mockEmbedding = [0.1, 0.2, 0.3, 0.4, 0.5];
      vi.mocked(embed).mockResolvedValue({
        embedding: mockEmbedding,
      } as EmbedReturn);
      const mockFetch = vi.fn().mockResolvedValue({ ok: true });
      const runtime = createMockRuntime({}, mockFetch);

      const result = await handleTextEmbedding(runtime, { text: "Hello world" });

      expect(result).toEqual(mockEmbedding);
      expect(vi.mocked(embed)).toHaveBeenCalled();
    });

    it("should handle string parameter directly", async () => {
      const mockEmbedding = [0.5, 0.6, 0.7];
      vi.mocked(embed).mockResolvedValue({
        embedding: mockEmbedding,
      } as EmbedReturn);
      const mockFetch = vi.fn().mockResolvedValue({ ok: true });
      const runtime = createMockRuntime({}, mockFetch);

      const result = await handleTextEmbedding(runtime, "Direct string input");

      expect(result).toEqual(mockEmbedding);
    });

    it("should handle null parameter", async () => {
      const mockEmbedding = [0.1, 0.2];
      vi.mocked(embed).mockResolvedValue({
        embedding: mockEmbedding,
      } as EmbedReturn);
      const mockFetch = vi.fn().mockResolvedValue({ ok: true });
      const runtime = createMockRuntime({}, mockFetch);

      const result = await handleTextEmbedding(runtime, null);

      expect(result).toEqual(mockEmbedding);
    });

    it("should return zero array on embed failure", async () => {
      vi.mocked(embed).mockRejectedValue(new Error("Embedding failed"));
      const mockFetch = vi.fn().mockResolvedValue({ ok: true });
      const runtime = createMockRuntime({}, mockFetch);

      const result = await handleTextEmbedding(runtime, { text: "test" });

      expect(result).toHaveLength(1536);
      expect(result.every((v: number) => v === 0)).toBe(true);
    });

    it("should use correct embedding model", async () => {
      vi.mocked(embed).mockResolvedValue({
        embedding: [0.1],
      } as EmbedReturn);
      const mockFetch = vi.fn().mockResolvedValue({ ok: true });
      const runtime = createMockRuntime({ OLLAMA_EMBEDDING_MODEL: "custom-embed:v2" }, mockFetch);

      await handleTextEmbedding(runtime, { text: "test" });

      const ollamaInstance = vi.mocked(createOllama).mock.results[0]?.value;
      expect(ollamaInstance.embedding).toHaveBeenCalledWith("custom-embed:v2");
    });
  });

  // ─── New: Object generation handlers ───
  describe("Object generation handlers", () => {
    beforeEach(() => {
      vi.clearAllMocks();
      setupOllamaMocks();
    });

    it("should generate object with handleObjectSmall", async () => {
      const mockObject = { name: "test", value: 42 };
      vi.mocked(generateObject).mockResolvedValue({
        object: mockObject,
      } as GenerateObjectReturn);
      const mockFetch = vi.fn().mockResolvedValue({ ok: true });
      const runtime = createMockRuntime({}, mockFetch);

      const result = await handleObjectSmall(runtime, {
        prompt: "Generate a test object",
        temperature: 0.7,
      } as ObjectGenerationParams);

      expect(result).toEqual(mockObject);
      expect(vi.mocked(generateObject)).toHaveBeenCalled();
    });

    it("should generate object with handleObjectLarge", async () => {
      const mockObject = { title: "Document", pages: 10 };
      vi.mocked(generateObject).mockResolvedValue({
        object: mockObject,
      } as GenerateObjectReturn);
      const mockFetch = vi.fn().mockResolvedValue({ ok: true });
      const runtime = createMockRuntime({}, mockFetch);

      const result = await handleObjectLarge(runtime, {
        prompt: "Generate a document object",
        temperature: 0.5,
      } as ObjectGenerationParams);

      expect(result).toEqual(mockObject);
    });

    it("should use no-schema output mode", async () => {
      vi.mocked(generateObject).mockResolvedValue({
        object: {},
      } as GenerateObjectReturn);
      const mockFetch = vi.fn().mockResolvedValue({ ok: true });
      const runtime = createMockRuntime({}, mockFetch);

      await handleObjectSmall(runtime, {
        prompt: "test",
        temperature: 0.7,
      } as ObjectGenerationParams);

      expect(vi.mocked(generateObject)).toHaveBeenCalledWith(
        expect.objectContaining({ output: "no-schema" })
      );
    });

    it("should return empty object on failure", async () => {
      vi.mocked(generateObject).mockRejectedValue(new Error("Generation failed"));
      const mockFetch = vi.fn().mockResolvedValue({ ok: true });
      const runtime = createMockRuntime({}, mockFetch);

      const result = await handleObjectSmall(runtime, {
        prompt: "test",
        temperature: 0.7,
      } as ObjectGenerationParams);

      expect(result).toEqual({});
    });
  });

  // ─── New: Model availability ───
  describe("Model availability", () => {
    it("should not pull when model is already available", async () => {
      const mockFetch = vi.fn().mockResolvedValue({ ok: true });

      await ensureModelAvailable("test-model", "http://localhost:11434/api", mockFetch);

      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(mockFetch).toHaveBeenCalledWith(
        "http://localhost:11434/api/show",
        expect.objectContaining({ method: "POST" })
      );
    });

    it("should pull model when not found locally", async () => {
      const mockFetch = vi
        .fn()
        .mockResolvedValueOnce({ ok: false, statusText: "Not Found" })
        .mockResolvedValueOnce({ ok: true });

      await ensureModelAvailable("new-model", "http://localhost:11434/api", mockFetch);

      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(mockFetch).toHaveBeenNthCalledWith(
        2,
        "http://localhost:11434/api/pull",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ model: "new-model", stream: false }),
        })
      );
    });

    it("should handle pull failure gracefully", async () => {
      const mockFetch = vi
        .fn()
        .mockResolvedValueOnce({ ok: false, statusText: "Not Found" })
        .mockResolvedValueOnce({ ok: false, statusText: "Server Error" });

      // Should not throw
      await ensureModelAvailable("bad-model", "http://localhost:11434/api", mockFetch);
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it("should handle connection errors gracefully", async () => {
      const mockFetch = vi.fn().mockRejectedValue(new Error("Connection refused"));

      // Should not throw
      await ensureModelAvailable("test-model", "http://localhost:11434/api", mockFetch);
    });

    it("should use default base URL when none provided", async () => {
      const mockFetch = vi.fn().mockResolvedValue({ ok: true });

      await ensureModelAvailable("test-model", undefined, mockFetch);

      expect(mockFetch).toHaveBeenCalledWith("http://localhost:11434/api/show", expect.anything());
    });

    it("should send model name in show request body", async () => {
      const mockFetch = vi.fn().mockResolvedValue({ ok: true });

      await ensureModelAvailable("llama3:8b", "http://localhost:11434/api", mockFetch);

      expect(mockFetch).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          body: JSON.stringify({ model: "llama3:8b" }),
        })
      );
    });
  });

  // ─── New: Error handling ───
  describe("Error handling", () => {
    beforeEach(() => {
      vi.clearAllMocks();
      setupOllamaMocks();
    });

    it("should handle text generation error gracefully", async () => {
      vi.mocked(generateText).mockRejectedValue(new Error("Model overloaded"));
      const mockFetch = vi.fn().mockResolvedValue({ ok: true });
      const runtime = createMockRuntime({}, mockFetch);

      const result = await handleTextLarge(runtime, {
        prompt: "test",
        stopSequences: [],
      } as GenerateTextParams);

      expect(result).toBe("Error generating text. Please try again later.");
    });

    it("should handle embedding error with zero array fallback", async () => {
      vi.mocked(embed).mockRejectedValue(new Error("Model not found"));
      const mockFetch = vi.fn().mockResolvedValue({ ok: true });
      const runtime = createMockRuntime({}, mockFetch);

      const result = await handleTextEmbedding(runtime, { text: "test" });

      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(1536);
      expect(result.every((v: number) => v === 0)).toBe(true);
    });

    it("should handle object generation error with empty object", async () => {
      vi.mocked(generateObject).mockRejectedValue(new Error("Invalid response"));
      const mockFetch = vi.fn().mockResolvedValue({ ok: true });
      const runtime = createMockRuntime({}, mockFetch);

      const result = await handleObjectLarge(runtime, {
        prompt: "test",
        temperature: 0.7,
      } as ObjectGenerationParams);

      expect(result).toEqual({});
    });

    it("should handle availability check failure within text handler", async () => {
      vi.mocked(generateText).mockResolvedValue({
        text: "still works",
      } as GenerateTextReturn);
      // Availability check fails but handler should continue
      const mockFetch = vi.fn().mockRejectedValue(new Error("Connection refused"));
      const runtime = createMockRuntime({}, mockFetch);

      const result = await handleTextSmall(runtime, {
        prompt: "test",
        stopSequences: [],
      } as GenerateTextParams);

      // Handler catches availability errors and proceeds to generation
      expect(result).toBe("still works");
    });
  });
});
