// The few calls Phoenix needs of whisper.cpp, with nothing in them whose
// layout Rust would have to know.
#include "whisper.h"
#include "ggml.h"

#include <algorithm>
#include <cmath>
#include <cstring>
#include <string>

namespace {
void quiet(ggml_log_level, const char *, void *) {}

struct Ear {
    whisper_context * context;
    int threads;
};

bool is_over(void * stop) {
    return *static_cast<const volatile unsigned char *>(stop) != 0;
}
} // namespace

extern "C" {

// Null when the file is no model.
void * phoenix_ear_open(const char * model, int threads) {
    whisper_log_set(quiet, nullptr);
    try {
        whisper_context_params params = whisper_context_default_params();
        params.use_gpu = false;
        whisper_context * context = whisper_init_from_file_with_params(model, params);
        return context ? new Ear{context, threads} : nullptr;
    } catch (...) {
        return nullptr;
    }
}

void phoenix_ear_close(void * ear) {
    if (ear) {
        whisper_free(static_cast<Ear *>(ear)->context);
        delete static_cast<Ear *>(ear);
    }
}

// Writes what was said into `text` and gives its length, or -1. `language`
// is two letters, or "auto". `span` is how much of the 30 seconds the model
// looks at is worth a look, in fiftieths of a second; `most` is how many of its
// words it may write. `certainty` is the mean logarithm of how likely each was.
int phoenix_ear_read(void * opened, const float * sound, int count, const char * language,
                     const char * hint, int span, int most, const unsigned char * stop,
                     char * text, int room, float * certainty) {
    Ear * ear = static_cast<Ear *>(opened);
    try {
        whisper_full_params params = whisper_full_default_params(WHISPER_SAMPLING_GREEDY);
        params.n_threads = ear->threads;
        params.language = language;
        params.initial_prompt = hint;
        params.audio_ctx = span;
        params.no_context = true;
        params.single_segment = true;
        params.no_timestamps = true;
        params.suppress_nst = true;
        params.print_progress = false;
        params.print_realtime = false;
        params.print_special = false;
        params.print_timestamps = false;
        params.greedy.best_of = 1;
        params.max_tokens = most;
        // A second and third try take as long again, for what was not clear.
        params.temperature_inc = 0.0f;
        params.abort_callback = is_over;
        params.abort_callback_user_data = const_cast<unsigned char *>(stop);
        if (whisper_full(ear->context, params, sound, count) != 0) {
            return -1;
        }
        std::string said;
        double sure = 0.0;
        int words = 0;
        for (int at = 0; at < whisper_full_n_segments(ear->context); at++) {
            // What is taken for noise is no speech.
            if (whisper_full_get_segment_no_speech_prob(ear->context, at) < 0.7f) {
                said += whisper_full_get_segment_text(ear->context, at);
                const int count = whisper_full_n_tokens(ear->context, at);
                for (int word = 0; word < count; word++) {
                    const float share = whisper_full_get_token_p(ear->context, at, word);
                    sure += std::log(std::max(share, 1e-6f));
                }
                words += count;
            }
        }
        if (static_cast<int>(said.size()) > room) {
            return -1;
        }
        std::memcpy(text, said.data(), said.size());
        *certainty = words > 0 ? static_cast<float>(sure / words) : 0.0f;
        return static_cast<int>(said.size());
    } catch (...) {
        return -1;
    }
}
}
