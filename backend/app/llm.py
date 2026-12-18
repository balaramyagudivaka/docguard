"""Talk to a large language model (LLM) that writes the answers.

DocGuard speaks the "OpenAI-compatible" chat format, which many providers share:
  - Ollama (free, runs on your own computer)  <- the default
  - Groq, OpenAI, and others: change LLM_BASE_URL, LLM_MODEL and LLM_API_KEY

Settings (environment variables, all optional):
  LLM_PROVIDER   "openai_compatible" (default), "demo" (no AI model: quotes the most
                 relevant sentences; used for the free live demo) or "fake" (tests)
  LLM_BASE_URL   default http://localhost:11434/v1  (Ollama on this computer)
  LLM_MODEL      default qwen3.5:4b
  LLM_API_KEY    default "ollama" (Ollama ignores it; hosted providers need a real key)
"""

import os
import re
from functools import lru_cache


class LLMUnavailable(Exception):
    """The LLM could not be reached or returned an error."""


class OpenAICompatibleLLM:
    def __init__(self, base_url: str, model: str, api_key: str) -> None:
        from openai import OpenAI  # imported here so tests never need a server

        self.client = OpenAI(base_url=base_url, api_key=api_key, timeout=120)
        self.model = model

    def complete(self, system: str, user: str) -> str:
        try:
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": system},
                    {"role": "user", "content": user},
                ],
                temperature=0,  # as consistent as possible: same question, same answer
            )
        except Exception as error:  # connection refused, unknown model, timeout...
            raise LLMUnavailable(str(error)) from error
        return (response.choices[0].message.content or "").strip()


class FakeLLM:
    """For tests: 'answers' by repeating everything it was given.

    That makes leak tests strict: if a forbidden chunk ever reached the prompt,
    it would show up word for word in the answer.
    """

    def complete(self, system: str, user: str) -> str:
        return f"FAKE ANSWER. I was given:\n{user}"


class ExtractiveLLM:
    """Demo mode: no AI model. Picks the sentences that best match the question.

    It reads the same numbered sources a real LLM would get (see ask.build_prompt),
    scores each sentence by how many of the question's words it shares, and returns
    the best ones with their [n] citation. It only ever quotes the sources it was
    given, so the permission guarantee is exactly the same as with a real LLM.
    """

    PREFIX = "Demo mode (no AI model connected): the most relevant passages are:"
    MAX_SENTENCES = 2
    MIN_RELATIVE_SCORE = 0.6  # extra sentences must score at least 60% of the best one
    STOPWORDS = {
        "the", "and", "for", "are", "was", "were", "what", "who", "when", "where", "why", "how",
        "does", "did", "our", "you", "your", "with", "that", "this", "from", "about", "have",
        "has", "can", "any", "all", "get", "is", "of", "to", "in", "a", "an", "on", "do",
    }
    SOURCE_PATTERN = re.compile(r"^\[(\d+)\] \(from [^\n]*\)\n(.*?)(?=\n\n\[\d+\] \(from |\Z)",
                                re.S | re.M)

    def _words(self, text: str) -> set[str]:
        return {w for w in re.findall(r"[a-z0-9]+", text.lower())
                if len(w) > 1 and w not in self.STOPWORDS}

    def complete(self, system: str, user: str) -> str:
        sources_part, _, question = user.rpartition("\n\nQuestion: ")
        question_words = self._words(question)

        scored = []  # (score, source number, position, sentence)
        for match in self.SOURCE_PATTERN.finditer(sources_part):
            number, text = int(match.group(1)), match.group(2)
            for position, sentence in enumerate(re.split(r"(?<=[.!?])\s+|\n+", text)):
                sentence = sentence.strip()
                if sentence:
                    score = len(question_words & self._words(sentence))
                    scored.append((score, number, position, sentence))

        if not scored:
            return ""
        best = sorted([s for s in scored if s[0] > 0], key=lambda s: (-s[0], s[1], s[2]))
        if not best:  # no shared words: fall back to the top search result's first sentence
            best = [min(scored, key=lambda s: (s[1], s[2]))]
        # Only add more sentences if they're nearly as relevant as the best one, so a
        # sentence sharing a single common word (like "days") doesn't tag along.
        picked = [s for s in best if s[0] >= best[0][0] * self.MIN_RELATIVE_SCORE][: self.MAX_SENTENCES]
        return self.PREFIX + "\n\n" + " ".join(f"{sentence} [{number}]"
                                                for _, number, _, sentence in picked)


@lru_cache  # create the client only once per process
def get_llm():
    provider = os.getenv("LLM_PROVIDER", "openai_compatible")
    if provider == "fake":
        return FakeLLM()
    if provider == "demo":
        return ExtractiveLLM()
    return OpenAICompatibleLLM(
        base_url=os.getenv("LLM_BASE_URL", "http://localhost:11434/v1"),
        model=os.getenv("LLM_MODEL", "qwen3.5:4b"),
        api_key=os.getenv("LLM_API_KEY", "ollama"),
    )
