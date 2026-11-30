export const origin = "https://asheed-eliyangod.vercel.app";
export const github = "https://github.com/AsheedEliyangod";
export const email = "asheedeliyangod@gmail.com";
export const profiles = [
  ["GitHub", github],
  ["LinkedIn", "https://www.linkedin.com/in/asheed-eliyangod-79802b350/"],
  ["itch.io", "https://asheedeliyangod.itch.io"],
];

export const featured = [
  {
    slug: "lost-light-1",
    name: "LOST LIGHT 1",
    type: "Flagship project",
    status: "In development · Android preparation",
    stack: ["Unity 6", "C#", "2D Lighting", "Android"],
    summary: "A 2D fantasy action adventure where the lantern is a tool for exploration, survival, and combat.",
    role: "Independent game developer at AE Studio. I develop the player mechanics and the interactions between lighting, energy, and enemies.",
    systems: "The public project documents variable-height jumping, lantern toggling, normal and strong light modes, energy management, and light interactions that reveal hidden elements or repel shadow creatures.",
    challenge: "Light needs to matter in combat and exploration while preserving a useful trade-off between normal and strong modes. The lantern uses separate intensity and energy settings for each mode.",
    validation: "A useful playtest starts in Forest_01: toggle the lantern, compare the energy drain of each light mode, then repeat the encounter with a pursuing enemy to observe its response to strong light.",
    outcome: "The public Unity project includes player combat, NPC dialogue, ability upgrades, XP and persistence, trial gates, and mobile controls for jumping, attacking, and using the lantern. The source includes an Android build profile. Expanded progression and encounters, including bosses, remain in development.",
    links: [["View source on GitHub", github + "/LOST-LIGHT"]],
    theme: "ember",
  },
  {
    slug: "ae-studio-dev-ai",
    name: "AE Studio Dev AI",
    type: "Development tooling",
    status: "Local development workflow",
    stack: ["Unity MCP", "Ollama", "Local LLMs", "C#"],
    summary: "A local Unity assistant workflow for scene analysis, C# changes, and human-reviewed validation.",
    role: "I use Unity MCP and local models served through Ollama to assist with Unity development. The workflow uses existing language models.",
    systems: "The workflow covers scene inspection, targeted C# edits, and controlled scene changes. I use bounded task instructions and human approval for changes to gameplay or scene state.",
    challenge: "A compile-clean Unity edit can still change scene or gameplay behavior. Scene inspection and approval precede functional verification in Play mode.",
    validation: "A typical task begins by recording the current scene behavior and defining an observable acceptance criterion. After reviewing the proposed edit, I check Unity compilation, exercise the affected gameplay path, and compare the result with the criterion.",
    outcome: "Compilation and play-mode checks give each proposed change a concrete review step. The assistant is used locally.",
    theme: "violet",
  },
  {
    slug: "mythora-legends",
    name: "Mythora Legends",
    type: "3D fantasy adventure",
    status: "In development",
    stack: ["Unity 6", "C#", "Blender", "Mixamo"],
    summary: "A third-person fantasy project centered on exploration, conversations, and close-range combat.",
    role: "I develop the third-person controller, village environment, NPC interactions, and gameplay systems for the project.",
    systems: "The source documentation describes movement, jumping, dodging, sword draw, attack and block inputs, enemy AI, and NPC interactions. Combat, inventory, and quests are still being iterated.",
    challenge: "Movement, combat, and NPC interactions share the same third-person scene and must remain usable as systems are iterated together.",
    validation: "The documented controls support manual checks for movement, dodge direction, and combat input. An integration check can follow the player from village traversal into NPC dialogue and then back into movement.",
    outcome: "The project documents a village environment, character controller, and NPC system. Combat, inventory, quests, and story are ongoing.",
    links: [["View source on GitHub", github + "/Mythora-Legends"]],
    theme: "forest",
  },
  {
    slug: "curveshot",
    name: "CurveShot",
    type: "Mobile physics game",
    status: "Technical assignment · Android build",
    stack: ["Unity 6", "C#", "Rigidbody", "URP", "Android"],
    summary: "A mini-golf game where drag direction and distance set up a physics-driven shot around obstacles.",
    role: "I built the mobile aiming, shot power, game flow, UI, and Android build for a Unity developer technical assignment.",
    systems: "Releasing the drag applies force to the Rigidbody. Gravity, surface angles, and colliders determine the ball’s path after launch, and a hole trigger detects successful completion.",
    challenge: "Shot power has to remain readable as players drag across different screens. The game maps drag distance to launch force and leaves the resulting roll to Unity Physics.",
    validation: "The project documentation describes tuning shot power and Rigidbody settings, then checking touch behavior across Android screen sizes. A shot regression check can vary drag distance and direction while watching launch, collision, and hole detection.",
    outcome: "The repository documents the Android build and includes gameplay captures.",
    image: { file: "/media/curveshot.jpg", alt: "CurveShot gameplay showing a low-poly mini-golf course", width: 1280, height: 576 },
    links: [["View source on GitHub", github + "/CurveShot"], ["Watch gameplay", "https://drive.google.com/file/d/1lc8FCdkJ8EAFvA9BaG4q9Md5GiZBenBk/view?usp=sharing"]],
    theme: "forest",
  },
];

export const archive = [
  { name: "Unity Slot Game Assignment", type: "Unity · WebGL", summary: "Reel animation, randomized outcomes, coin accounting, and result feedback in a browser build.", links: [["Play WebGL build", "https://asheedeliyangod.github.io/Unity-Slot-Game-Assignment/"], ["Source", github + "/Unity-Slot-Game-Assignment"]] },
  { name: "Dexhigh Dragon Battle", type: "Unity · Technical assessment", summary: "A 2.5D combat scene with range-based enemy decisions, ability cooldowns, and a win-to-restart flow.", links: [["Source and gameplay details", github + "/Dexhigh-DragonBattle"]] },
  { name: "Global Game Jam · Kochi", type: "Unity · Game jam · 2025", summary: "Designed levels and mechanics for a Unity prototype submitted during a 48-hour jam." },
  { name: "GLITCH", type: "Unreal Engine 5 · Prototype", summary: "An atmospheric prototype exploring interaction, scene flow, and player feedback." },
  { name: "Isometric Temple Prototype", type: "Three.js · Browser prototype", summary: "An exploration of temple composition, isometric camera readability, and player navigation.", links: [["Open on itch.io", "https://asheedeliyangod.itch.io/isometric-temple"], ["Source", github + "/isometric-temple-game-design"]] },
  { name: "Playable 3D Portfolio", type: "Three.js · React", summary: "Explore a woodland as a fox in the latest browser-based portfolio game. The original sail-and-walk prototype is preserved in the source repository.", links: [["Play Fox Adventure", "/explore/"], ["Original source", github + "/My-Portfolio"]] },
  { name: "Astrocade Game Project", type: "2D gameplay experiment", summary: "Player mechanics and animation in a stylized 2D prototype." },
  { name: "UI/UX Newspaper Website Concept", type: "Interface design", summary: "A responsive newspaper concept focused on reading and layout." },
  { name: "3D Character & Environment Experiments", type: "Blender · Mixamo", summary: "Character concepts, animation workflow, and environment composition experiments." },
];

export const skills = [
  ["Game development", "Unity 6, C#, 2D and 3D gameplay, physics, player input, enemy AI, combat, NPC interactions, UI, level design, and Android."],
  ["AI-assisted development", "Unity MCP, Ollama, local language models, Codex, scoped technical instructions, AI-generated code review, and validation workflows."],
  ["Testing and quality assurance", "Gameplay testing, bug reproduction, debugging, regression checks, acceptance criteria, build validation, and mobile performance tuning."],
  ["Tools and platforms", "Git, GitHub, URP, Android, and WebGL in project work. Familiarity with Unreal Engine, Godot, Blender, and Figma."],
];
