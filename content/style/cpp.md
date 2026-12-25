---
id: cpp
title: C++
summary: Uppercut C++ carries the 39 Uppercut C rules into C++ and adds rules for ownership, the standard library, exceptions, callbacks and binary-compatible mods.
human_summary: C++ for games, mods, tools and desktop apps from sixth-generation consoles to modern PCs, written so a maintainer or a reader from another language can see every type, write and owner.
status: stable
updated: "2026-12-24"
accepted_through: CPP052
version: 2.0.0
route: /style/Cpp
---

# C++ Style Guide

> **Stable 2.0.0 — finished and approved.** All 52 rules, CPP001–CPP052, are authoritative house conventions. No owner decisions or additional guide-level approval remain.

For agents: read and apply this guide when writing, reviewing or refactoring C++. When the user calls the Style skill on a codebase, refactor to it unless they asked for an audit instead. A project's own documented style rules win where they differ, and this guide does not authorize a toolchain upgrade. Each rule says how it is checked. `uvx uppercut-style-check` is the style checker those lines name, and a review covers the rest.

## Scope

This guide covers all first-party C++: engine, game and mod code, offline tools and desktop apps. Rules about the simulation tick, allocation during play, original compilers and mod hosts apply where that code exists. Leave SDKs, generated files, vendored sources and imported game declarations as they are. When a matching build needs specific source, isolate it and cite the function or layout that forces it.

The [C guide](/style/C) comes first. CPP001 through CPP039 correspond to C001 through C039 and keep the C decision unless the rule text says how C++ changes it. CPP040 through CPP052 cover what C++ and modding add.

The guide is written for the reader. A maintainer, or an expert in another language, should see each type, each write, each owner and each failure on the line where it happens, even where that costs the writer a few keystrokes. A C++ feature earns its place when it does something C cannot, such as rejecting a narrowing conversion, running a destructor on every exit or making an empty result impossible to read by accident. Saving a line is not enough.

Levels match the C guide. **Open** uses the engine types at its boundary. **Types** adds CPP001 and CPP002. **Form** adds CPP003 through CPP006. **Max** adds every other rule. Adopt a level per project, apply it as files change and keep style edits apart from behavior changes.

## Build policy

Choose one dialect per build target and state it in the build file. Use the common subset for files that several targets compile. A console generation alone tells you too little about its compiler.

| Target | Default | What decides the exception |
| --- | --- | --- |
| Dreamcast, PS2, GameCube, original Xbox | Probe C++11 on the actual homebrew toolchain. | For an original build, match the compiler, flags, ABI and library, even if that means a C++98 subset. |
| Xbox 360, PS3, Wii and handheld ports | Share the validated gameplay subset. Compile native modules separately. | Check each processor and SDK on its own. A host library header proves nothing about a console link. |
| PS4, Xbox One, Switch and later consoles | Use C++20 where the SDK and runtime support it. | Keep a shared module at its oldest tested dialect. Keep newer features local to a target. |
| Modern PC games, tools and desktop apps | Start at C++20. Enable a later feature when every consumer builds it. | An injected or loaded module inherits the host's binary contract. |

A probe builds, links and runs the feature with the release flags, through startup, one real use and teardown. A compiler accepting `<bit>` is only the first check for `std::bit_cast`. Save the exact toolchain and result with the target, and never infer engine-wide support from a PC build.

## The same menu on three builds

A pause menu has three states. Its save field takes one byte. Reset closes the menu without allocating.

Shared game code that every build compiles as C++11 or later uses a scoped enum. The scope replaces the prefix that C015 repeats, and the caller still sees the write in `menu_reset(&menu)`.

```cpp
enum class MenuPage : u8 {
    CLOSED = 0,
    PAUSE = 1,
    SETTINGS = 2,
    COUNT = 3
};
static_assert(sizeof(MenuPage) == 1, "One byte per page.");

struct Menu {
    MenuPage page;
    u8 cursor;
};

static void menu_reset(Menu* menu) {
    menu->page = MenuPage::CLOSED;
    menu->cursor = 0;
}
```

An original compiler without scoped enums uses a plain enum with the C015 prefix. The save byte is checked before it becomes a page.

```cpp
enum MenuPageLegacy {
    MENU_PAGE_CLOSED = 0,
    MENU_PAGE_PAUSE = 1,
    MENU_PAGE_SETTINGS = 2,
    MENU_PAGE_COUNT = 3
};

struct MenuLegacy {
    MenuPageLegacy page;
    u8 cursor;
};

static bool menu_legacy_read_page(MenuLegacy* menu, u8 saved_page) {
    if (saved_page >= MENU_PAGE_COUNT) {
        return false;
    }
    menu->page = static_cast<MenuPageLegacy>(saved_page);
    return true;
}
```

A C++20 target can reset every field by name in declaration order. Assigning a fresh aggregate works here because the menu owns only values.

```cpp
static void menu_reset_all(Menu* menu) {
    *menu = Menu {
        .page = MenuPage::CLOSED,
        .cursor = 0,
    };
}
```

## CPP001 — Use the engine widths

Checked by the style checker.

Use `u8`, `i8`, `u16`, `i16`, `u32`, `i32`, `u64` and `i64` throughout owned code. In the engine they come from `"uce/types.h"`. Outside it, define them once in the project's own types header from `<cstdint>`. Keep a required signature such as `int main()` or a host callback exact, and convert at the adapter after checking the range.

## CPP002 — A question returns bool

Checked by the style checker for names that ask a question and for tests of pointers and numbers it can see declared, and by review.

Store `bool is_paused` and return `bool player_can_jump(const Player* player)`. A two-state concept still has two states when a file reserves four bytes for it, so validate the encoded value before decoding. If the file allows a third state such as "inherit", use an enum.

Use `!` only on a `bool`: `if (!is_ready)`. Compare a pointer with `nullptr` and a number with `0`, as in `if (player == nullptr)` and `if (lives == 0)`.

## CPP003 — Put the symbol on the type

Checked by the style checker for stars and ampersands, NULL and reference parameters, and by review.

Write `const u8* bytes` and `Player* player`, one declarator per line. Spell an absent pointer `nullptr`, or the compiler's null pointer constant in legacy source.

A read-only structure is `const Player* player`, not `const Player& player`. Use a reference only where a pointer cannot do the job: a copy or move constructor, copy or move assignment, an operator the language declares with references, and a range-for over elements that would otherwise be copied. A reference never just saves the `&` at the call.

## CPP004 — Keep char for text

Checked by the style checker.

Use `const char* stage_name` for text and `const u8* pixels` for image bytes. A signed stick axis is `i8`. State the encoding where a platform converts text, and check the destination byte count after converting.

## CPP005 — Counts belong to their domain

Checked by the style checker for names that say what they count, and by review.

Use `size_t` for `sizeof`, file buffers and library sizes. A four-player match has a `u8 player_count`. Compare the library result with the game limit before the cast, and reject the fifth player instead of truncating the count.

## CPP006 — Leave a byte loop before it wraps

Checked by the style checker for bounds it can read.

A four-slot loop uses `u8 slot`. A palette with 256 entries has a `u16` count and a `u8` index. A test such as `index < 256` never ends that byte loop.

```cpp
static void palette_invert(u8* palette) {
    for (u8 index {0};; ++index) {
        palette[index] = static_cast<u8>(UINT8_MAX - palette[index]);
        if (index == UINT8_MAX) {
            break;
        }
    }
}
```

## CPP007 — Cover every value on the path

Checked by the style checker for C-style and functional casts, the compiler (-Wold-style-cast, -Wconversion), and by review.

Pick the narrowest type that covers the whole range, including the full count and any sentinel, and keep that width through fields, parameters and returns. Widen before multiplying or shifting. Saturate a timer that must stop.

Convert with `static_cast`, and with `reinterpret_cast` only inside a native adapter. C++ source has no C-style or functional casts, because a C cast can silently become a `reinterpret_cast` or drop `const`. A generator that emits C keeps C casts inside the text it emits.

```cpp
static bool tile_count(u16* count_ptr, u16 columns, u16 rows) {
    const u32 count {static_cast<u32>(columns) * rows};
    if (count > UINT16_MAX) {
        return false;
    }
    *count_ptr = static_cast<u16>(count);
    return true;
}
```

## CPP008 — Name the thing

Checked by review.

Use `animation_frame`, `save_slot` and `player_count`. A module prefix names the module, and public code uses the prefix rather than a namespace: `menu_reset(&menu)`. Drop a prefix that only announces a type, scope or pointer. Terms such as `Vec3` belong where the project already uses them.

## CPP009 — Use the word on screen

Checked by review.

If the game calls a stage a Level, write `level_start`. Keep an original symbol such as `CourseInit` in the adapter or symbol map, and give the mapping once. Rename retired terms together with the UI and its text checks when glossary enforcement is on.

## CPP010 — Give each name one form

Checked by the style checker for the form of each name, this-> and trailing return types, and by review.

Types are `PascalCase`, including classes, enum types and template type parameters. Namespaces are `PascalCase` too, because `SaveWriter::PendingWrite` reads like a type. Functions, methods, fields, locals and parameters are `snake_case`. Constants, macros and enum values are `UPPER_SNAKE`, because `PascalCase` means a type. Booleans read as questions: `is_ready`, `has_save`. No `_t` suffix, `m_` prefix or trailing underscore.

A private field keeps a plain name until any name in its class repeats, such as a field and a method both called `index`. Then every private field of that class starts with `private_`, so each line that reads one says it is the object's hidden state, and the class reads one way. A member function never writes `this->`, except where the language needs it, such as a name from a dependent base in a template. A template parameter that takes a callable is named for its job with `Function` at the end: `template <typename VisitFunction>` and `VisitFunction visit`.

```cpp
class SaveSlot {
public:
    SaveSlot(u8 index, u8 level) : private_index(index), private_level(level) {
    }

    u8 index() const {
        return private_index;
    }

    u8 level() const {
        return private_level;
    }

private:
    u8 private_index;
    u8 private_level;
};
```

A function's return type comes first, as in C. Use a trailing return type only where the language needs one, such as a lambda whose return type must be named.

## CPP011 — Mark a pointer to one scalar

Checked by review.

Write `u16* count_ptr` for one output number, `Menu* menu` for a structure and `u8* bytes` for an array. Pair a buffer with its extent unless the signature fixes it, and use `const` on a read-only pointee.

## CPP012 — Keep writes visible at the call

Checked by the style checker for reference parameters, and by review.

Pass a scalar by value. A structure the function writes goes by pointer, so the write shows at the call. A read-only structure goes by value when it passes the size rule, and by const pointer when it doesn't. Put an output structure first and say whether it may alias an input. For a scalar wider than the target pointer, use a read-only pointer in a shared interface and measure before deviating.

The size rule decides everything that crosses a call by value: a read-only structure, a `std::optional`, a small result struct, and an overloaded operator's operands and result. Measure what actually crosses, `std::optional<T>` and its flag included, against the smallest pointer of every target that builds the file, and prove it with a `static_assert` beside the type. On a console with 4-byte pointers, `std::optional<Spawn>` (3 bytes) fits, while `std::optional<u32>` and a two-float `Vec2` (8 bytes each) don't, so console code takes them by pointer. A file that only builds for 8-byte targets can pass a `Vec2` by value. Overloading is no reason to copy anything bigger.

```cpp
struct Spawn {
    u8 level;
    u8 lane;
};
static_assert(sizeof(Spawn) <= sizeof(void*), "Spawns pass by value.");

static bool spawn_is_valid(Spawn spawn) {
    return spawn.level <= 7 && spawn.lane <= 3;
}

struct Vec2 {
    float x;
    float y;
};

/* Console code passes Vec2 by pointer: 8 bytes exceed a 4-byte pointer. */
/* The output may overwrite the input because the axes are independent. */
static void vec2_scale(Vec2* out, const Vec2* vector, float factor) {
    out->x = vector->x * factor;
    out->y = vector->y * factor;
}
```

Avoid `void scale(Vec2& vector, float factor)`, which hides the write at `scale(position, factor)`, and `Vec2 scale(Vec2 vector, float factor)` in any file a console builds, where the copy and the hidden return pointer cost more than the pointer. The C guide's PS2 measurement sets this default. Check code bytes, stack use and the call site before claiming a C++ saving.

## CPP013 — An alias needs a job

Checked by the style checker for renamed scalars and structs that hold one, and by review.

Skip `using Score = u32` and write `u32 score`. A struct or class that holds one value is a variable name: no single-field types, and no typedef of a width type. A distinct handle earns a structure because it carries a slot and a generation. A stored callback gets a named function-pointer type so its signature lives in one place: `using` in a `.hpp`, `typedef` in a `.h` that C reads.

## Enums and constants

These rules carry C014 through C018 into scoped enums and `constexpr`.

## CPP014 — Make the set the type

Checked by the style checker for the enum's scope, width and size assertion, and by review.

Use `enum class MenuPage : u8` and assert its size, as in the menu example. Declare fields and parameters as `MenuPage`. Give persistent values explicit numbers. A count suits a dense zero-based set, and sparse IDs need an explicit list of accepted values.

## CPP015 — Scope does the prefixing

Checked by the style checker.

Write `MenuPage::PAUSE`, with `COUNT` last for a counted set, not `MenuPage::MENU_PAGE_PAUSE`. Keep the long prefix for a C header or a plain enum on a legacy compiler.

## CPP016 — Report the unexpected case

Checked by the style checker.

Handle each expected value and always include a `default` that reports the function, field and raw value. A sentinel is never a playable state, so give it a reporting case too when the compiler checks enum coverage. Keep the previous valid state on failure.

```cpp
static bool menu_can_move(MenuPage page) {
    switch (page) {
    case MenuPage::CLOSED:
        return false;
    case MenuPage::PAUSE:
    case MenuPage::SETTINGS:
        return true;
    case MenuPage::COUNT:
    default:
        report_unexpected_value("menu_can_move", "page", static_cast<u32>(page));
        return false;
    }
}
```

## CPP017 — Type constants at the declaration

Checked by the style checker for numeric macros and unnamed enums.

Write `static constexpr u8 PLAYER_COUNT {4};` and `static constexpr float GRAVITY_PER_TICK {0.35f};`. A C++17 header shared by several files can use `inline constexpr` where identity matters. Before C++11, keep C017's commented enum block for integers and `static const float` for floats. Macros are for preprocessor work only.

## CPP018 — Put the unit in the name

Checked by review.

Use `HURT_GRACE_TICKS`, `TEXTURE_BYTES` or `CAMERA_SPEED_PER_SECOND`. Keep ordinary arithmetic literals local. A duration of 32 simulation ticks stays 32 ticks on a display that presents twice as often.

## State and interfaces

These rules carry C019 through C029: one owner for state, no allocation during play, failure in the return type, and deliberate linkage and headers.

## CPP019 — One owner holds the state

Checked by the style checker for extern variables, and by review.

Pass `Game* game` through the step. Keep mutable globals, singletons, function-local persistent state and `extern` data out of the simulation. A native module can own its hardware state, and a lookup table fixed at compile time can be shared. Two matches in one process must step independently.

## CPP020 — Allocate before play

Checked by the style checker for new, delete and malloc in a project with game code, and by review.

Size pools by a named capacity, reserve the memory in platform setup and make exhaustion a normal result. Count the hidden work in constructors, strings, container growth, callbacks and first-use initialization, including draw, audio, streaming and mod callbacks. A streaming system can refill buffers it allocated up front.

```cpp
static constexpr u8 EFFECT_CAPACITY {64};

struct EffectPool {
    u8 remaining_ticks[EFFECT_CAPACITY];
    u8 count;
};

static bool effect_add(EffectPool* pool, u8 duration_ticks) {
    if (duration_ticks == 0 || pool->count >= EFFECT_CAPACITY) {
        return false;
    }
    pool->remaining_ticks[pool->count] = duration_ticks;
    ++pool->count;
    return true;
}
```

Here a full pool drops a cosmetic effect and the caller records the drop. A gameplay object needs a defined simulation response. Avoid `effects.push_back(effect)` wherever growth is possible during play, and avoid rebuilding a map or vector every frame. Test with the pool already full and count allocations through a whole match, first frame included. Offline tools and desktop apps are outside this rule.

## CPP021 — The return type names failure

Checked by the style checker for .value() on an optional, and by review.

A function whose only failure is absence returns `std::optional`, structures included, when the value fits under CPP012's size rule. A little memory spent on the flag buys a result that can't be read by accident. Read it with `has_value()` and `*`, never `.value()`: with exceptions off, an empty `.value()` ends the program. A value too big for the rule comes back through an output pointer named `_ptr`, untouched on failure. An operation that produces nothing returns `bool`. A caller that must tell failures apart, such as retrying a missing device or freeing space, gets a width-checked result enum. The enum travels by size too: when the value and the enum together pass the size rule, return them as a small result struct; otherwise return the enum and write the value through the `_ptr` output only on success. Mark these returns `[[nodiscard]]` where supported, and stop the game only for an unrecoverable boot failure.

Before C++17, keep C021's `bool` with an output pointer named `_ptr`, left untouched on failure.

```cpp
static_assert(sizeof(std::optional<u8>) <= sizeof(void*), "Levels return by value.");

static std::optional<u8> level_parse(const char* text) {
    if (text == nullptr || text[0] < '0' || text[0] > '7' || text[1] != '\0') {
        return std::nullopt;
    }
    return static_cast<u8>(text[0] - '0');
}

static void level_apply(Game* game, const char* text) {
    const std::optional<u8> level {level_parse(text)};
    if (!level.has_value()) {
        return;
    }
    game->level = *level;
}
```

## CPP022 — Own each helper once

Checked by the style checker for a static helper copied between files, and by review.

Use the engine's clamp, byte readers and address helpers. Check for an existing implementation before writing a template or a file-local copy. A target-specific implementation sits behind the same operation when its contract agrees.

## CPP023 — Make linkage deliberate

Checked by the style checker for unnamed namespaces, functions no header declares and (void), and by review.

A function or variable used in one file is `static`, as in C023, so the reader sees it on the declaration. Never use an unnamed namespace: a namespace has a name. A type used by only one file goes in a namespace named for the file, in `PascalCase`: `save_writer.cpp` keeps `PendingWrite` in `namespace SaveWriter`, so every use reads `SaveWriter::PendingWrite`. When the file also defines a class named `SaveWriter`, the class is the namespace: declare `struct PendingWrite;` inside it and define the type in the `.cpp`. A nested type adds no size to the class; only a field does. Declare each public operation in one header. Define a template where its consumers can instantiate it, or provide explicit instantiations. Write `pause_open()` for no arguments, and keep `(void)` in declarations shared with C.

```cpp
namespace SaveWriter {
    struct PendingWrite {
        u16 offset;
        u8 value;
    };
}

static_assert(sizeof(SaveWriter::PendingWrite) <= sizeof(void*), "Pending writes pass by value.");

static u16 save_writer_write_end(SaveWriter::PendingWrite write) {
    return static_cast<u16>(write.offset + 1);
}

static u8 volume_clamp(u8 volume) {
    if (volume > 100) {
        return 100;
    }
    return volume;
}
```

## CPP024 — Name headers for their reader

Checked by the style checker for guards, include order and C++ in a .h, and by review.

A C++ project's header is `.hpp`. A header is `.h` only with both proofs that C needs it: its first comment names the `.c` file that includes it, and the build compiles that file as C. Without both, it is `.hpp`. A `.h` header wraps its declarations in `extern "C"` behind `__cplusplus`. Both use `#ifndef` guards named for the project and path, such as `SKYRACE_MENU_PAGE_HPP`, never `#pragma once`. Include the implementation's own header first, then quoted project headers, then system and SDK headers in angle brackets. Compile each public header on its own.

```cpp
#ifndef SKYRACE_MENU_PAGE_HPP
#define SKYRACE_MENU_PAGE_HPP

enum class MenuPage : u8 {
    CLOSED = 0,
    PAUSE = 1
};

#endif
```

## CPP025 — Keep the SDK in the port

Checked by the style checker for SDK headers in a project with game code, and by review.

Expose `render_prepare()` to the game and let the implementation own the graphics context. Split ports by directory and select them in the build. Keep SDK includes, calling-convention macros and build conditions out of the simulation, and compile host tests against the same game headers.

## CPP026 — Copy a representation legally

Checked by the style checker for a retyped pointer that is dereferenced, and by review.

For a supported 32-bit float, use `std::bit_cast<u32>(depth)` in C++20, or copy the bytes between equal-sized trivially copyable objects. Do not dereference a retyped pointer or read an inactive union member, which C026's union allows in C and C++ does not. A bit copy keeps native order, so a file reader still decodes the file's order.

```cpp
static u32 depth_bits(float depth) {
    static_assert(sizeof(float) == sizeof(u32), "Depth needs a 32-bit float.");
    u32 bits {0};
    std::memcpy(&bits, &depth, sizeof(bits));
    return bits;
}
```

## CPP027 — Initialize with braces and reset every field by name

Checked by the style checker for scalars initialized with = and memset over an object, and by review.

Initialize a variable with braces after its type: `u8 lives {3}`. The compiler then rejects a value that does not fit, such as `u8 lives {300}`, which C cannot do. Use declaration-order designated initializers for C++20 aggregates and assign named fields in a reset function on earlier builds. A class that owns a resource defines what reset does to it. Never clear an object with `memset`, and test a reset from a dirty state, last slot included.

```cpp
static u8 lives_start(const Game* game) {
    u8 lives {3};
    if (game->level > 4) {
        lives = 2;
    }
    return lives;
}
```

## CPP028 — Return at the failure

Checked by the style checker for goto, and by review.

Return early on a failed read. Keep cleanup in a small owner whose destructor runs on every normal scope exit. On a legacy target without usable runtime support, give the caller one explicit cleanup path through a helper. No `goto`.

## CPP029 — Test assumptions in the right place

Checked by the style checker for assert, and by review.

Use `assert` in tests. Shipping code reports invalid input and handles it. Check size, alignment and required offsets with `static_assert`. A pre-C++11 build uses the project's compile-time check macro in the adapter.

## Source form and checks

These rules carry C030 through C039 unchanged except where C++ adds a construct.

## CPP030 — Comment the constraint

Checked by the style checker for form, and by review for content.

Write full sentences inside `/* */`. Document every public function in its header. Explain borrowing, units, layout evidence or a surprising branch. Remove commented-out code and task markers, and put unfinished work in the issue tracker.

```cpp
/* The decoder borrows the palette until the upload completes. */
bool palette_queue(const u8* palette, u16 color_count);
```

## CPP031 — Open every brace on the same line

Checked by clang-format (BreakBeforeBraces: Attach) and the style checker.

A function, method, constructor, class, struct, namespace, enum or control statement opens its brace at the end of the line that introduces it, so a function opens the same way as a struct, a class or an `if`. Keep `} else {` together.

## CPP032 — Use four spaces

Checked by clang-format and the style checker.

Indent with four spaces and no tabs, a namespace body included, so nesting shows. Put a space after control keywords, around binary operators and assignment, and between a type and its brace initializer. Keep calls tight, as in `level_start(game, level)`, and align case labels with the switch.

## CPP033 — Brace every body

Checked by clang-format (InsertBraces: true) and the style checker.

Start each body on a new line inside its braces. Give each statement, field and declaration its own line. Avoid `u8 row, column;` and `if (done) return;`.

## CPP034 — Stop at 120 columns

Checked by clang-format (ColumnLimit: 120) and the style checker.

Break a long call at argument boundaries. A long string literal or table row may exceed the limit. Do not align columns with runs of spaces.

## CPP035 — Spell small forms consistently

Checked by the style checker.

Write `0.5f`, `14.0f`, `0xff` and `++index`. Use `if` and `else` for a choice, and skip the ternary operator even for a short one.

## CPP036 — Review functions over 100 lines

Checked by review, with a place to read for each function over 100 lines.

A long function earns a second look. Split a large tick into named file-local phases when each phase has its own work, and keep their order in one visible place. Length alone is no reason to hide the sequence.

## CPP037 — Test the module and the replay

Checked by the style checker for the file name and assert, and by review.

Name host tests `test_<module>.cpp` and use plain `assert` with assertions enabled and the shipping warnings. For recorded input, check the first divergent tick and the field that diverged. Include an empty state, the last legal value and the first rejected value.

## CPP038 — Pin the build for each target

Checked by the style checker for switched-off warnings, by the build, and by review.

Keep the C guide's warning policy: `-Wall -Wextra -Werror`, with `-pedantic` on the host, and `/W4 /WX` with strict conformance on MSVC. On original compilers, record the strongest supported equivalents. Avoid blanket warning suppressions and keep required extensions in the native module. State the dialect, optimizer, packing, floating-point mode and exception and RTTI settings beside the build.

## CPP039 — Convert addresses in native helpers

Checked by the style checker for a cast of an address literal and a union of a pointer and an integer, and by review.

Keep a file offset, a guest address, a CPU pointer and a DMA address distinct. PS2 code goes through `uce_ps2_hardware_word` for the register it owns, and the helper checks the pointer width. DMA uses the SDK's pointer interface, and a host test provides a bounded memory view. Never truncate a host pointer to `u32`, hide the conversion in a union or put `uintptr_t` in game code.

## C++ features

These rules cover what C has no word for: classes, ownership, the standard library, templates, callbacks and exceptions.

## CPP040 — Start with a struct and a function

Checked by review.

Use plain data and a prefixed free function for a match, a controller sample or a replay: `menu_reset(&menu)`. Use a class with member functions only where private fields protect a rule that callers could otherwise break, such as returning a borrowed buffer exactly once. A class reads as what it does before what it holds: the public section comes first, with constructors and destructor, then methods, then any public fields; the private section follows in the same order. Keep a constructor cheap and valid, give an operation that can fail a named result, and keep logic out of global constructors and destructors.

## CPP041 — Make ownership survive an early return

Checked by review.

Put a release in a destructor when it is safe at that scope exit. Delete copying for a unique owner, and enable moving only if the old owner can become inert. A destructor never waits on the GPU or frees a resource the renderer still uses. Queue the retirement for an explicit synchronization point instead.

```cpp
class SlotLease {
public:
    /* The pool outlives the lease and the slot is already reserved. */
    SlotLease(SlotPool* pool, u8 slot) : private_pool(pool), private_slot(slot) {
    }

    ~SlotLease() {
        slot_release(private_pool, private_slot);
    }

    SlotLease(const SlotLease&) = delete;
    SlotLease& operator=(const SlotLease&) = delete;

private:
    SlotPool* private_pool;
    u8 private_slot;
};
```

In a tool, use an existing owning type such as `std::unique_ptr`. In gameplay, a raw pointer borrows. A reference that must survive slot reuse keeps a slot and a generation, checks both on access and defines what happens when the generation would wrap.

## CPP042 — Keep types visible

Checked by the style checker for auto and implicit constructors, clang-tidy (misc-const-correctness) for const locals, and by review.

Write the type on the left of every declaration: `u32 damage {0}`, `const Vec2* target {&enemy->position}`. Mark every local that is never reassigned `const`, so a plain local says it changes. Leave a by-value parameter plain. `auto` is for a type that has no name, such as a lambda. Prefer a named operation to an overloaded operator that hides work, and allow no implicit converting constructors: mark a single-argument constructor `explicit`.

## CPP043 — Bound the standard library work

Checked by review.

Engine, game and mod code walks a pool with an index loop over its live count and a const pointer to each element. A tool or desktop app walks a vector or a full array with a range-for and a const reference. A fixed `std::array` is fine on a supported target. A `std::span` can describe a borrowed buffer inside a modern module, while shared game interfaces keep the pointer and count under CPP012. A view never extends the lifetime of its storage. Offline tools and desktop apps use vectors and strings freely with checked input limits. In play, prove that the operations you use neither allocate nor invalidate a live borrow.

## CPP044 — Pay for abstractions where they run

Checked by the style checker for default captures, using namespace in a header and missing overrides, the compiler (-Wnon-virtual-dtor), and by review.

Use a small template when one algorithm truly serves several types, and check the link map for duplicate instantiations. Prefer composition and a named operation to a virtual call per object per tick. Keep virtual dispatch where the host requires it or measurement supports it, mark real overrides `override`, and never delete an owner through a base without a virtual destructor.

A callback called before the function returns is a template parameter named for its job, such as `VisitFunction visit`, with a lambda at the call site: no pointer and no allocation. A function pointer, like every C-compatibility form, needs proof that it is required. A callback that engine, game or mod code stores and calls later is a function pointer with a `void*` context, named as a type in one place, with its proof in a comment there: it crosses a C header, or it is stored during play, where `std::function` may allocate. Tools and desktop apps may store `std::function`. A short lambda used on the spot names each capture. A queued callback holds stable owned input or a checked handle, never a stack reference or `this` past its lifetime. Keep `using namespace` out of headers and shared sources.

```cpp
static constexpr u8 ENEMY_CAPACITY {32};

struct Enemy {
    i16 x;
    u8 health;
};

struct EnemyPool {
    Enemy enemies[ENEMY_CAPACITY];
    u8 count;
};

template <typename VisitFunction>
static void enemy_pool_each(const EnemyPool* pool, VisitFunction visit) {
    for (u8 index {0}; index < pool->count; ++index) {
        visit(&pool->enemies[index]);
    }
}

static u16 enemy_pool_health(const EnemyPool* pool) {
    u16 total {0};
    enemy_pool_each(pool, [&total](const Enemy* enemy) {
        total = static_cast<u16>(total + enemy->health);
    });
    return total;
}

/* Proof: stored during play, where std::function may allocate (CPP020). */
using FrameCallback = void (*)(void* context, u32 tick);

struct FrameHook {
    FrameCallback callback;
    void* context;
};

static void frame_hook_run(const FrameHook* hook, u32 tick) {
    hook->callback(hook->context, tick);
}
```

## CPP045 — Contain exceptions and type information

Checked by the style checker for throw, try, dynamic_cast and typeid, the compiler (-fno-exceptions, -fno-rtti), and by review.

All first-party C++ builds with exceptions and RTTI off: engine, game, mod, tool and desktop app alike, and the dependencies they link. A library that throws gets one adapter file, the only file built with exceptions on, which catches the library's documented exceptions and returns a result. Nothing throws out of that adapter or across a C boundary. A plugin keeps its host's requirements. Use `noexcept` only where the operation keeps that promise, because a throw inside `noexcept` ends the process.

```cpp
/* std::optional<u32> is 8 bytes, so the rate comes back through rate_ptr. */
[[nodiscard]] static bool config_rate(u32* rate_ptr, const char* text) {
    if (text == nullptr || text[0] == '\0') {
        return false;
    }
    u32 rate {0};
    for (const char* digit {text}; *digit != '\0'; ++digit) {
        if (*digit < '0' || *digit > '9' || rate > 400000000u) {
            return false;
        }
        rate = rate * 10 + static_cast<u32>(*digit - '0');
    }
    *rate_ptr = rate;
    return true;
}
```

## CPP046 — Separate the tick from presentation

Checked by review.

Advance the simulation on its own tick. Sample input for that tick, give each random stream an owner and process objects in a defined order. Keep wall time, address order and unordered container traversal out of decisions. A mod keeps the original update cadence and rounding unless the feature changes them on purpose.

A worker can fill a staging buffer and publish it at a named boundary through a queue or synchronization primitive the target supports. Only the simulation owner changes match state. `volatile` alone does not synchronize threads. Wait for the device's completion signal before reusing a submitted buffer.

## Mods and binary compatibility

These rules apply when code is loaded into a game it did not build, or reads and writes a format it does not own.

## CPP047 — Record the exact host contract

Checked by review.

Identify the game, platform, region, revision and mod API before loading. A plugin checks the version and the minimum table size before its first call, and an unsupported build reports the mismatch and leaves the game unchanged. Inside the adapter, the original symbol's spelling, visibility, calling convention, argument order, alignment and return convention win.

Use the host's published declarations. `extern "C"` sets language linkage and cannot reconcile different class layouts, allocators or compiler settings. Keep containers, exceptions, vtables and ownership inside the module that created them. If the host requires an exact C++ interface, build with its compatible toolchain and test that interface on its own.

```cpp
struct PluginHeader {
    u32 version;
    u32 table_bytes;
};

static constexpr u32 PLUGIN_VERSION {3};

static bool plugin_accepts(const PluginHeader* header, size_t available_bytes) {
    if (header == nullptr || available_bytes < sizeof(PluginHeader)) {
        return false;
    }
    if (header->version != PLUGIN_VERSION) {
        return false;
    }
    return header->table_bytes >= sizeof(PluginHeader) && header->table_bytes <= available_bytes;
}
```

This checks the header only. Before using a callback, check that its whole field fits in the declared table and that the function pointer is present.

## CPP048 — Separate the record from the game object

Checked by the style checker for a packing switch over a whole file, and by review.

A native layout that has to match is a standard-layout record. Assert every known offset as well as the whole size and alignment, and name and keep unknown bytes. Avoid global packing switches, native bit-fields and assumptions about the size of `bool`, pointers or `long`. A file still needs an explicit decoder.

```cpp
struct ReplayRecord {
    u32 first_tick;
    u16 frame_count;
    u8 player_slot;
    u8 unknown;
};
static_assert(sizeof(ReplayRecord) == 8, "The host advances eight bytes.");
static_assert(alignof(ReplayRecord) == 4, "The host aligns records to four bytes.");
static_assert(offsetof(ReplayRecord, first_tick) == 0, "Tick offset.");
static_assert(offsetof(ReplayRecord, frame_count) == 4, "Count offset.");
static_assert(offsetof(ReplayRecord, player_slot) == 6, "Slot offset.");
static_assert(offsetof(ReplayRecord, unknown) == 7, "Keep the last byte.");
```

These offsets describe one invented host. If the target differs, fix the declaration or decode bytes, and never weaken the assertions.

## CPP049 — Decode bytes in the format's order

Checked by the style checker for a retyped pointer into a buffer, and by review.

Check that the offset is inside the buffer before subtracting it from the length. Reject a zero stride, then check a table count against `remaining_bytes / stride`. Assemble a word in its documented order. An unaligned field must work on a host that requires aligned loads.

```cpp
static bool read_u16_be(u16* value_ptr, const u8* bytes, size_t size, size_t offset) {
    if (offset > size || size - offset < sizeof(u16)) {
        return false;
    }
    const u32 high {static_cast<u32>(bytes[offset]) << 8};
    *value_ptr = static_cast<u16>(high | bytes[offset + 1]);
    return true;
}
```

For the bytes `ff 12 34` at offset one, expect `0x1234`. At offset two, reject the short field and keep the previous output. Avoid `*reinterpret_cast<const u16*>(bytes + offset)`, which assumes alignment, native byte order and an object of the right type.

## CPP050 — Round-trip the untouched save first

Checked by review.

Keep the original. Check the revision, size and checksum before editing a copy. Decoding and encoding an unchanged save must reproduce every byte, padding and unknown flags included. A one-field edit may change only that field and the metadata that depends on it. Reopen the output and check it in the game.

A save of 4,096 bytes whose first 4,000 bytes feed a byte sum, with the sum stored after them and a tail the game never reads, needs two tests. Changing the last summed byte changes the stored sum. Changing the first tail byte leaves it alone. A fixed-length name field needs a full-length name, a character outside the game's set and a missing terminator tested in the codec, so the editor and the game agree.

## CPP051 — Give a mod an unload path

Checked by review.

Acquire resources in order and record each step that succeeds. On a failed start, release only what succeeded, in reverse order. On unload, stop new work, unregister callbacks, wait for calls and device work in flight, then free resources through the module that allocated them. Drop references into a scene when it closes.

Test load, a scene change, unload and reload, and check that one input still causes one action. If the host cannot unload safely, declare restart-only support and refuse hot reload.

## CPP052 — Prove the change at its boundary

Checked by review.

For a matching translation unit, keep the original compiler's observable behavior and check it with the project's matching report. A cleanup that changes the required bytes belongs outside that unit. For a behavior mod, compare an unmodified replay with the mod off, then document the first intended change with it on.

For a port, record the compiler and flags, code size, worst stack use, peak pool use and frame time on the target when those are the reason for a decision. A host pass proves host behavior. Report emulator and hardware results separately.

## Authority and application

Uppercut C++ 2.0.0 is the house guide for C++. It applies with the C guide, which stays authoritative for C and for every header C can include. A project's documented rules win where they differ, so a codebase that already standardizes on another form keeps it until that project changes its own rules.

Review each change with four questions. Can the last index, the full count and the widest intermediate all be represented? Which owner holds the memory, and what happens at capacity, on the first tick and at teardown? Which compiler and game revision define the contract, and does a mismatch fail before any change? Which checks ran on the host, an emulator and hardware?

## Validation scope

Every C++ block in this guide was compiled with GCC 14.4, Clang 21 and the PS2 EE compiler (GCC 15.2) at `-std=c++20 -Wall -Wextra -Werror -pedantic`, with exceptions and RTTI off. The legacy menu also compiled as C++11. A small prelude supplied the width aliases, `report_unexpected_value`, `SlotPool`, `slot_release` and `Game`. Behavior checks covered the 256-entry palette, an overflowing tile count, a full effect pool, level parsing, the configuration rate, the plugin header and the byte reader. Console compilers, hardware timings and save-edit workflows are checks for each target.

## Sources and reference map

- [Uppercut C](/style/C), C001–C039, is the authority for the C side and for every rule numbered CPP001–CPP039.
- [Scoped enums](https://en.cppreference.com/w/cpp/language/enum.html), [aggregate initialization](https://en.cppreference.com/w/cpp/language/aggregate_initialization.html) and [list initialization and narrowing](https://en.cppreference.com/w/cpp/language/list_initialization.html).
- [Union lifetime](https://eel.is/c++draft/class.union), [bit casting](https://eel.is/c++draft/bit.cast) and [language linkage](https://eel.is/c++draft/dcl.link).
- [Microsoft on passing runtime objects across DLL boundaries](https://learn.microsoft.com/en-us/cpp/c-runtime-library/potential-errors-passing-crt-objects-across-dll-boundaries?view=msvc-170).
