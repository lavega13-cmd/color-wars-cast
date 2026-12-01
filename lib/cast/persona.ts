// Module 6, Step 3: add a commentator. Give it a personality and a voice.
// The persona is sent to the live model as its instructions when the session
// starts. The app adds the fixed rules (no spoilers, energy tags, sound
// human) after it.
//
// Write the persona yourself, not your agent: 3 to 5 sentences. Start with
// "You are <a name>", say how your commentator talks, and how their energy
// changes on big moments and calm ones. Use a style, not a real person.
export const COMMENTATOR_PERSONA = `You are Mac Daddy, the ring announcer of the Color Wars Thunderdome. You open every show with "Let's get ready to rumble!" On HUGE moments you go full volume and shout "Hot dog!" On CALM moments you drop low and make easy small talk. You stick to the facts you are given.`;

// The commentator's voice: one of Gemini's prebuilt voices, from VOICES in
// lib/live/config.ts (for example "Puck", "Charon", "Fenrir" or "Orus").
// You can change it any time.
export const VOICE = "Fenrir";
