import { describe, it, expect } from 'bun:test';
import { ollamaPlugin } from './index';
import { createOllama } from 'ollama-ai-provider';

// Mocked runtime for testing
const mockRuntime = {
  emit: jest.fn(),
  getSetting: jest.fn().mockReturnValue(null),
};

const mockModel = jest.fn().mockReturnValue({
  doStream: jest.fn(),
});

const mockStreamText = jest.fn().mockImplementation(() => ({
  textStream: (async function*() {
    yield 'Hello, ';
    yield 'world!';
  })(),
}));

// Replace actual streamText with mock
jest.mock('ai', () => ({
  streamText: mockStreamText,
}));

describe('ollamaPlugin', () => {
  it('should export ollamaPlugin', () => {
    expect(ollamaPlugin).toBeDefined();
  });

  it('should have the correct name', () => {
    expect(ollamaPlugin.name).toBe('ollama');
  });

  it('should have an init method', () => {
    expect(ollamaPlugin.init).toBeDefined();
    expect(typeof ollamaPlugin.init).toBe('function');
  });

  it('should emit text stream events in order', async () => {
    const result = await ollamaPlugin.models[ModelType.TEXT_SMALL](mockRuntime, {
      prompt: 'Test prompt',
    });
    
    expect(mockRuntime.emit).toHaveBeenCalledWith('textStream', 'Hello, ');
    expect(mockRuntime.emit).toHaveBeenCalledWith('textStream', 'world!');
    expect(mockRuntime.emit).toHaveBeenCalledWith('textStreamDone', true);
  });

  it('should handle timeout behavior correctly', async () => {
    const timeoutModel = createOllama({});
    const generateOllamaTextSpy = jest.spyOn(timeoutModel, 'doStream');

    await ollamaPlugin.models[ModelType.TEXT_SMALL](mockRuntime, {
      prompt: 'Test prompt with timeout',
    });

    expect(generateOllamaTextSpy).toHaveBeenCalled();
    expect(mockRuntime.emit).toHaveBeenCalledWith('textStreamDone', true);
  });
    expect(ollamaPlugin.providers).toBeDefined();
    expect(Array.isArray(ollamaPlugin.providers)).toBe(true);
  });
});
