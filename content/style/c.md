---
id: c
title: C
summary: Uppercut C is a 39-rule C23 house style for retro and modern game code, built around exact widths, owned state, closed enums, visible failure and checked layouts.
human_summary: C23 written for Uppercut Engine and the consoles it targets, so a maintainer can see every width, owner, write and failure from the line in front of them.
status: stable
updated: "2026-12-17"
accepted_through: C039
version: 1.0.0
route: /style/C
---

# C Style Guide

> **Stable 1.0.0 — finished and approved.** All 39 rules, C001–C039, are authoritative house conventions. Devin Thomas approved C001–C038 on December 2, 2026 and added C039 on December 5, 2026. No owner decisions or additional guide-level approval remain.

For agents: read and apply this guide when writing, reviewing or refactoring C. It was written for Uppercut Engine and the games built on it, and it applies to any C codebase. Outside the engine, define the C001 width aliases in the project's own types header. C++ follows the C++ guide at /style/Cpp. A project's own documented style rules win where they differ.

## Scope and levels

The guide covers first-party C: the engine, its plugins, and games built on it. Vendored and SDK code is outside it.

A project chooses a style level in its project file. Each level includes the ones below it.

| Level | Rules |
| --- | --- |
| Open | None. The project uses the engine's types where it calls the engine. |
| Types | C001, C002 |
| Form | C003–C006 |
| Max | C007–C039 |

The engine, its example and Uppercut's own games are held to Max. Each rule says how it is checked: by the style checker, by the compiler, by the formatter, or by review. C009 can be switched off on its own at Max.

The language is C23. C++ projects follow a separate guide; where a rule exists only because of C, it says so.

## Types level

## C001 — Exact-width integers everywhere

Checked by the style checker.

Every integer is `u8`, `i8`, `u16`, `i16`, `u32`, `i32`, `u64` or `i64`. Do not write `int`, `long`, `short`, `unsigned`, `signed`, SDK aliases or `<stdint.h>` names. A signature fixed by an SDK or the C runtime keeps the types it was given and is listed as an exception in the checker's settings.

```c
i8 lives;
u16 score_ticks;
```

Avoid:

```c
int lives;
unsigned score_ticks;
uint16_t combo;
```

## C002 — `bool` for anything with exactly two states

Checked by the style checker where it can tell, and by review.

If a value can only be in two states, it is `bool`, set with `true` and `false`. This holds for fields, parameters, locals and return types. `u8` is for numbers. A function that answers a question returns `bool`.

```c
bool is_shielded;

bool player_can_jump(const Player* player);
```

Avoid:

```c
u8 shielded;

u8 player_can_jump(const Player* player);   /* returns 1 or 0 */
```

## Form level

## C003 — The pointer star belongs to the type

Checked by the style checker.

```c
const u8* bytes;
```

Avoid:

```c
const u8 *bytes;
```

## C004 — `char` is for text only

Checked by the style checker.

`char` holds characters and strings. A small number is `u8` or `i8`. Raw bytes are `u8`.

```c
const char* stage_name;
u8 difficulty;
```

Avoid:

```c
char difficulty;
unsigned char damage;
```

## C005 — `size_t` is for host and SDK sizes only

Checked by the style checker.

`size_t` appears where the C library or an SDK asks for it: `sizeof` results, `memcpy` lengths, file sizes. A count of game things gets a width chosen from its range.

```c
u16 enemy_count;
```

Avoid:

```c
size_t enemy_count;
```

## C006 — A loop over a byte range uses `u8` and leaves before it wraps

Checked by the style checker.

A loop whose range fits in 0 to 255 counts in `u8`. A loop that must visit all 256 values has an explicit exit before the index wraps.

```c
for (u8 slot = 0; slot < PLAYER_COUNT; ++slot) {
    reset_player(&players[slot]);
}

for (u8 index = 0;; ++index) {
    palette[index] = shade(index);
    if (index == UINT8_MAX) {
        break;
    }
}
```

Avoid:

```c
for (i32 slot = 0; slot < PLAYER_COUNT; ++slot) {
    reset_player(&players[slot]);
}
```

## Max level

## C007 — The smallest width that covers every reachable value

Checked by review.

Choose each integer's width from the range it can reach, and use the same width for the same value everywhere it travels. Check arithmetic before narrowing: products, shifts and packed bits. Narrowing is always an explicit cast, and a counter that must not wrap saturates.

```c
u8 stage; /* 0 to 7 everywhere it is passed */

void stage_start(Game* game, u8 stage);

if (enemy->age_ticks < UINT8_MAX) {
    ++enemy->age_ticks;
}
```

Avoid:

```c
i8 stage;
void stage_start(Game* game, i32 stage);  /* the same value at two widths */
```

## C008 — A name says what the thing is

Checked by review.

Names are whole words a reader understands without being told. Do not use an abbreviation that people must agree on first, or a prefix that names a property instead of the thing. A module's prefix is the module's plain name.

```c
i32 fixed_multiply(i32 left, i32 right);
typedef struct {
    float x;
    float y;
    float z;
} Vec3;
```

Avoid:

```c
i32 det_fx_mul(i32 a, i32 b);
typedef struct { float x, y, z; } V;
```

## C009 — Code uses the glossary's words

Checked by review and by a text check on what reaches the screen. Can be switched off on its own.

An identifier for a game concept uses the term the project's glossary approves, which is the word the screen shows. When a term is retired, its identifiers are renamed in a planned change. Do not invent a new word for something the glossary already names. The terminology skill and the text check carry the details.

```c
/* The glossary says: Level, World. */
void level_start(Game* game, u8 level);
```

Avoid:

```c
/* The glossary retired "course" and the screen says "Level". */
void course_start(Game* game, u8 course);
```

## C010 — One form for each kind of name

Checked by the style checker.

Functions and variables are `snake_case`. Types are `PascalCase` with no `_t`. Constants, macros and enumerators are `UPPER_SNAKE`. A `bool` reads as a statement or a question.

```c
typedef struct {
    bool is_ready;
    bool has_shield;
} Player;
```

Avoid:

```c
typedef struct {
    u8 ready;
    u8 shield;
} player_t;
```

## C011 — A pointer to a single value says so in its name

Checked by review.

When a parameter is a pointer to one scalar, its name ends in `_ptr`: the thing is the value, and the parameter is only its address. Pointers to structures and arrays keep the plain name.

```c
void aim_at_target(const Player* player, bool* is_on_target_ptr);
```

Avoid:

```c
void aim_at_target(const Player* player, bool* is_on_target);
```

## C012 — Pass by value what fits in a pointer; pass every structure by pointer

Checked by review.

A value the size of a pointer or smaller is passed by value. Every structure is passed by pointer, including small maths values such as a three-float vector, and the pointer is `const` unless the function writes through it. A function that produces a structure takes an output pointer first.

Measured on the console compilers, the pointer form was smaller or equal in code and stack in every case, and about 40% smaller on PlayStation 2.

```c
typedef struct {
    float x;
    float y;
    float z;
} Vec3;

void vec3_scale(Vec3* out, const Vec3* vector, float factor);
void vec3_add(Vec3* out, const Vec3* left, const Vec3* right);

void predict_position(Vec3* out, const Vec3* position, const Vec3* velocity, float ticks) {
    Vec3 step;
    vec3_scale(&step, velocity, ticks);
    vec3_add(out, position, &step);
}
```

Avoid:

```c
typedef struct {
    float x;
    float y;
    float z;
} Vec3;

Vec3 predict_position(Vec3 position, Vec3 velocity, float ticks) {
    return vec3_add(position, vec3_scale(velocity, ticks));
}

void set_volume(const u8* volume);        /* smaller than a pointer: pass it by value */
```

## C013 — No typedef that only renames

Checked by the style checker.

Define a type when it does something: a structure with members, or an enum whose values are each named. When the type already exists, the variable's name carries the meaning.

```c
u32 random_state;
```

Avoid:

```c
typedef u32 RandomState;
typedef Vec3 Position;
```

## C014 — A closed set is an enum, the enum states its width, and the enum is the type

Checked by the style checker.

A value that can only be one of a named set is a typedef'd enum with a declared width, and a static assert on its size. Every field, parameter and return that carries the value is declared with the enum type. A plain C enum is four bytes on these compilers, which is why the width is stated.

```c
typedef enum : u8 {
    VIDEO_MODE_480I,
    VIDEO_MODE_480P,
    VIDEO_MODE_720P,
    VIDEO_MODE_COUNT
} VideoMode;
static_assert(sizeof(VideoMode) == 1, "VideoMode is one byte");

VideoMode video_mode(void);
bool video_set_mode(VideoMode mode);
```

Avoid:

```c
enum VideoMode { VIDEO_480I, VIDEO_480P, VIDEO_720P };
u8 video_mode(void);                      /* the enum exists and is never used */

typedef u8 VideoMode;                     /* an alias plus loose constants */
enum { VIDEO_480I, VIDEO_480P, VIDEO_720P };
```

## C015 — Enumerators carry their enum's name

Checked by the style checker. A C-only rule: C++ would use `enum class`.

Every enumerator starts with the enum's name in `UPPER_SNAKE`. An enum that is counted ends with `NAME_COUNT`.

```c
typedef enum : u8 {
    MENU_PAGE_CLOSED,
    MENU_PAGE_PAUSE,
    MENU_PAGE_SETTINGS,
    MENU_PAGE_COUNT
} MenuPage;
```

Avoid:

```c
typedef enum { CLOSED, PAUSE, SETTINGS } MenuPage;
```

## C016 — A switch handles every expected value and always has a default that reports

Checked by the style checker.

Every value the switch expects has its own case. There is always a `default`, and it handles an unexpected value by reporting which value arrived and where, so the fault is easy to find. It never passes silently.

```c
switch (page) {
case MENU_PAGE_CLOSED:
    break;
case MENU_PAGE_PAUSE:
    draw_pause_menu(menu);
    break;
case MENU_PAGE_SETTINGS:
    draw_settings_menu(menu);
    break;
default:
    report_unexpected_value("menu_draw", "page", (u32)page);
    break;
}
```

Avoid:

```c
switch (page) {
case MENU_PAGE_PAUSE:
    draw_pause_menu(menu);
    break;
default:
    break;                                /* settings silently draws nothing */
}
```

## C017 — Integer constants are enum blocks; float constants are `static const`

Checked by the style checker.

A whole-number constant lives in an unnamed enum block. A float constant is `static const float`. `#define` is kept for what only the preprocessor can do: include guards, build flags and conditional compilation. An unnamed enum, structure or union carries a short comment saying what it is.

```c
/* Constants. */
enum {
    GAME_TICKS_PER_SECOND = 60,
    PLAYER_COUNT = 4
};

static const float GRAVITY_PER_TICK = 0.35f;
```

Avoid:

```c
#define GAME_TICKS_PER_SECOND 60
#define GRAVITY_PER_TICK (0.35f)
```

## C018 — A number that means something gets a name

Checked by review.

A literal that carries game meaning, such as a duration, a distance or a tuning value, is a named constant with its unit in the name or a comment. Plain arithmetic such as `0`, `1`, `2` and `0.5f` stays literal.

```c
/* Constants. */
enum {
    HURT_GRACE_TICKS = 32
};

player->hurt_ticks = HURT_GRACE_TICKS;
```

Avoid:

```c
player->hurt_ticks = 32;
```

## C019 — State lives in a structure with one owner

Checked by the style checker for `extern` variables, and by review.

Game state is a structure passed by pointer. Simulation files hold no mutable file-scope variables and no `extern` globals. A platform file may keep file-local state for the hardware it owns.

```c
void game_reset(Game* game);
```

Avoid:

```c
extern u8 current_stage;
static Player players[PLAYER_COUNT];      /* in a simulation file */
```

## C020 — No allocation during play

Checked by the style checker.

Game and engine code use fixed-size pools with named capacities. `malloc` and its relatives appear only in platform setup code that runs before the first tick.

```c
/* Constants. */
enum {
    ENEMY_CAPACITY = 64
};

static Enemy enemies[ENEMY_CAPACITY]; /* in a platform or pool-owning file */
```

Avoid:

```c
Enemy* enemy = malloc(sizeof(Enemy));     /* inside the step */
```

## C021 — Failure shows in the return type

Checked by review.

A function that can fail returns `bool` when there is one way to fail, and a named enum when the caller must tell failures apart. Do not return `u8` with 1 and 0, and do not mix -1 into a value. Stopping the program is for boot failures only.

```c
bool save_load(Game* game);

typedef enum : u8 {
    SAVE_RESULT_SAVED,
    SAVE_RESULT_NO_DEVICE,
    SAVE_RESULT_DEVICE_FULL,
    SAVE_RESULT_COUNT
} SaveResult;

SaveResult save_write(const Game* game);
```

Avoid:

```c
u8 save_load(Game* game);
i8 save_write(const Game* game);          /* -1, -2 and 0 with comments */
```

## C022 — A helper exists once

Checked by the style checker.

A small helper such as a clamp is written once, in the engine, and used from there. A file does not define its own copy.

```c
#include "uce/math.h"

speed = uce_clamp_float(speed, 0.0f, SPEED_LIMIT);
```

Avoid:

```c
static float clamp(float value, float low, float high)   /* in each file */
```

## C023 — Everything is `static` unless a header declares it

Checked by the style checker.

A function or variable used in one file is `static`. A public function is declared in exactly one header, and callers include that header. A function with no parameters says `(void)`.

```c
#include "sound.h"

sound_logo_start();
```

Avoid:

```c
void sound_logo_start(void);              /* a prototype pasted into the caller */

sound_logo_start();
```

## C024 — Headers have one guard form and one include order

Checked by the style checker.

A header is guarded with `#ifndef PROJECT_FILE_H`, never `#pragma once`. A `.c` file includes its own header first, then project headers in quotes, then system and SDK headers in angle brackets.

```c
#ifndef SKYRACE_PLAYER_H
#define SKYRACE_PLAYER_H
```

```c
#include "player.h"
#include "game.h"
#include "uce/types.h"

#include <string.h>
```

Avoid:

```c
#ifndef PLAYER_H                          /* collides across projects */
#include <uce/types.h>                    /* a project header in angle brackets */
```

## C025 — Portable code includes no SDK header

Checked by the style checker.

Game code and the engine's core include only the engine's headers and the C library. SDK headers and SDK types stay in console and native files. Platforms are split by directory, and `#if` is for build flags.

```c
/* render.h, included by game code */
void render_prepare(void);
```

Avoid:

```c
/* render.h, included by game code */
#include <gsKit.h>
void render_prepare(GSGLOBAL* context);
```

## C026 — Reinterpret bits through a union, never through a cast pointer

Checked by the style checker.

To read a float's bits or pack fields into a word, use a union or `memcpy`. Do not cast a pointer to another type and dereference it.

```c
union {
    float as_float;
    u32 as_bits;
} depth = {.as_float = inverse_depth};
```

Avoid:

```c
u32 bits = *(u32*)&inverse_depth;
```

## C027 — Initialise by field name, and reset by naming every field

Checked by review.

Structures and tables are initialised with designated initialisers. A reset assigns a compound literal that names what it sets. Do not zero a structure with `memset` and then patch fields: say what each field becomes.

```c
*menu = (Menu){
    .page = MENU_PAGE_CLOSED,
    .cursor = 0,
    .is_open = false,
};
```

Avoid:

```c
memset(menu, 0, sizeof(*menu));
menu->page = MENU_PAGE_CLOSED;
```

## C028 — No `goto`

Checked by the style checker.

`goto` is not used. A failure path is an early return, a nested check or a small function.

```c
static bool copy_save(const SaveSlot* from, SaveSlot* to) {
    if (!slot_read(from)) {
        return false;
    }
    if (!slot_write(to)) {
        return false;
    }
    return true;
}
```

Avoid:

```c
    if (!slot_read(from)) goto failed;
```

## C029 — `assert` is for tests; a static assert is for layout facts

Checked by the style checker.

Shipping code does not call `assert`: it handles the case or reports it. Tests use `assert` freely. A fact about sizes or layout is checked at compile time.

```c
static_assert(sizeof(MeshVertex) == 16, "mesh vertex stride");
```

Avoid:

```c
assert(index < count);                    /* in shipping code */
```

## C030 — Comments give the reason, in full sentences

Checked by the style checker for form, and by review for content.

Comments use `/* */`, are full sentences, and say why, what unit, or who owns something. They do not restate the next line. Every public function has a comment in its header. No TODO, FIXME or commented-out code.

```c
/* Collision grace keeps a simultaneous volley to one hit per player. */
```

Avoid:

```c
// increment i
/* TODO fix later */
```

## C031 — Open every brace on the same line

Checked by the formatter.

A function, like a struct, enum or control statement, opens its brace at the end of the line that introduces it, with `} else {` together.

```c
void game_reset(Game* game) {
    if (game->is_paused) {
        game_resume(game);
    } else {
        game_restart(game);
    }
}
```

Avoid:

```c
void game_reset(Game* game)
{
```

## C032 — Spaced

Checked by the formatter.

A space follows `if`, `for`, `while` and `switch`, and surrounds binary operators and assignment. Indentation is four spaces, with no tabs.

```c
if (player->age_ticks < UINT8_MAX) {
    armor = (pilot_count + 1) * base_armor / 2;
}
```

Avoid:

```c
if(player->age_ticks<UINT8_MAX){armor=(pilot_count+1)*base_armor/2;}
```

## C033 — Braces on every body; one statement and one declaration per line

Checked by the formatter and the style checker.

Every `if`, `else`, `for` and `while` body has braces and starts on its own line. Each statement is on its own line, and each variable or field has its own declaration.

```c
u8 kind;
u8 lane;
bool is_active;

if (!game->is_started) {
    return;
}
```

Avoid:

```c
u8 active,kind,lane;

if (!game->is_started) return;
clear_enemies(game); clear_shots(game);
```

## C034 — Lines stop at 120 columns

Checked by the formatter.

A long string literal or table row may run over.

## C035 — Small forms: literals, increments, and no ternary

Checked by the formatter and the style checker.

Float literals have a digit on both sides of the point and an `f`. Hex digits are lowercase. Loops use `++index`. The ternary operator is not used: write `if` and `else`.

```c
float ledge_height = 14.0f;
if (kind == ENEMY_KIND_BALLOON) {
    ledge_height = 30.0f;
}
```

Avoid:

```c
float ledge_height = kind == ENEMY_KIND_BALLOON ? 30 : kind == ENEMY_KIND_THROWER ? 22 : 14;
float half = .5f;
```

## C036 — No hard limit on function size; long functions are flagged

Checked by review, with a flag from the style checker.

A function over 100 lines is flagged for review. A long step function is split into named `static` functions, one per phase.

## C037 — Tests are `test_<module>.c` with plain `assert`

Checked by the style checker.

Each module's host test is `test_<module>.c`, uses `assert`, and builds with the same warnings as the code. Recorded replays count as tests.

## C038 — One standard and the same warnings on every build

Checked by the build.

C23 everywhere, with GNU extensions only where an SDK needs them. Every build uses `-Wall -Wextra -Werror`, host builds add `-pedantic`, and no warning is switched off with `-Wno-`.

## C039 — Pointers become addresses only through the console's address helpers

Checked by the style checker.

Native code that needs a hardware address as a pointer calls the console's address helper: on PlayStation 2, `uce_ps2_hardware_word` in `uce/native/ps2_address.h`, a plain cast with a static assert that the console's pointers are 32 bits, so a build with wider pointers, such as a 64-bit host test, fails to compile instead of losing half an address. A pointer handed to DMA goes through the SDK's calls, which take pointers. The helper needs no `uintptr_t`, which C001 keeps out of the code; a conversion the helper does not cover gets a helper beside it, made the same way. A host test of code that needs an address gives it one through its own seam. Never convert through a union with a pointer member and an integer member: it does the same bit copy as the cast, hides it, and on a 64-bit host reads half of the pointer or bytes nobody wrote.

```c
#include "uce/native/ps2_address.h"

static const volatile u32* vu1_data(void) {
    return uce_ps2_hardware_word(VU1_DATA_ADDRESS);
}
```

Avoid:

```c
static u32 dma_address(const void* pointer) {
    union {
        const void* as_pointer;
        u32 as_word;
    } address = {.as_pointer = pointer};
    return address.as_word;
}
```

## Authority and application

These rules were each approved against a pair of real examples from the owner's code, which are kept privately. This guide does not by itself migrate an existing project: a project adopts a level, and older files are brought up to it when they are next changed. A change made only for style does not alter behaviour, and a file is not reformatted unless it is otherwise being changed.

Report what was checked and how: the style check, the build's warnings, the host tests and any console run are separate results.
