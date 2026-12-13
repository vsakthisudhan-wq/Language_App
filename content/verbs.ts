import type { Verb } from "./types";

/**
 * Present-tense verbs for Grade 6. Forms are stored without the pronoun;
 * content/index.ts adds je / j', tu, il / elle...
 */
export const PRONOUNS = ["je", "tu", "il / elle", "nous", "vous", "ils / elles"] as const;
export const PRONOUNS_EN = ["I", "you (one friend)", "he / she", "we", "you (polite or a group)", "they"] as const;

export const VERB_GROUPS: { id: Verb["group"]; name: string; tip: string }[] = [
  {
    id: "er",
    name: "Regular -ER verbs",
    tip: "Take off -er and add: -e, -es, -e, -ons, -ez, -ent. The -e, -es and -ent endings are silent!",
  },
  {
    id: "ir",
    name: "Regular -IR verbs",
    tip: "Take off -ir and add: -is, -is, -it, -issons, -issez, -issent.",
  },
  {
    id: "re",
    name: "Regular -RE verbs",
    tip: "Take off -re and add: -s, -s, (nothing), -ons, -ez, -ent.",
  },
  {
    id: "irregular",
    name: "Irregular verbs",
    tip: "These very common verbs follow their own pattern. Learn them by heart!",
  },
];

export const VERBS: Verb[] = [
  // Irregular
  { id: "etre", infinitive: "être", en: "to be", group: "irregular", pron: "EH-truh", present: ["suis", "es", "est", "sommes", "êtes", "sont"], example: { fr: "Nous sommes en sixième année.", en: "We are in Grade 6." } },
  { id: "avoir", infinitive: "avoir", en: "to have", group: "irregular", pron: "ah-VWAR", present: ["ai", "as", "a", "avons", "avez", "ont"], example: { fr: "J'ai onze ans.", en: "I am eleven years old." }, note: "French uses avoir for age: « J'ai onze ans » (I have eleven years)." },
  { id: "aller", infinitive: "aller", en: "to go", group: "irregular", pron: "ah-LAY", present: ["vais", "vas", "va", "allons", "allez", "vont"], example: { fr: "Je vais à l'école.", en: "I go to school." }, note: "It ends in -er but it is irregular." },
  { id: "faire", infinitive: "faire", en: "to do / to make", group: "irregular", pron: "FEHR", present: ["fais", "fais", "fait", "faisons", "faites", "font"], example: { fr: "Tu fais tes devoirs.", en: "You are doing your homework." }, note: "Weather uses faire: « Il fait froid »." },
  { id: "prendre", infinitive: "prendre", en: "to take", group: "irregular", pron: "PRAHN-druh", present: ["prends", "prends", "prend", "prenons", "prenez", "prennent"], example: { fr: "Je prends l'autobus.", en: "I take the bus." } },

  // -ER
  { id: "parler", infinitive: "parler", en: "to speak", group: "er", pron: "par-LAY", present: ["parle", "parles", "parle", "parlons", "parlez", "parlent"], example: { fr: "Nous parlons français.", en: "We speak French." } },
  { id: "aimer", infinitive: "aimer", en: "to like / to love", group: "er", pron: "ay-MAY", present: ["aime", "aimes", "aime", "aimons", "aimez", "aiment"], example: { fr: "J'aime le chocolat.", en: "I like chocolate." }, note: "Je becomes j' before a vowel: j'aime." },
  { id: "jouer", infinitive: "jouer", en: "to play", group: "er", pron: "zhoo-AY", present: ["joue", "joues", "joue", "jouons", "jouez", "jouent"], example: { fr: "Ils jouent au hockey.", en: "They play hockey." } },
  { id: "manger", infinitive: "manger", en: "to eat", group: "er", pron: "mahn-ZHAY", present: ["mange", "manges", "mange", "mangeons", "mangez", "mangent"], example: { fr: "Nous mangeons une pomme.", en: "We are eating an apple." }, note: "With nous it keeps an e: mangeons (so the g stays soft)." },
  { id: "habiter", infinitive: "habiter", en: "to live (in a place)", group: "er", pron: "ah-bee-TAY", present: ["habite", "habites", "habite", "habitons", "habitez", "habitent"], example: { fr: "J'habite à Toronto.", en: "I live in Toronto." }, note: "The h is silent, so je becomes j': j'habite." },
  { id: "regarder", infinitive: "regarder", en: "to watch / to look at", group: "er", pron: "ruh-gar-DAY", present: ["regarde", "regardes", "regarde", "regardons", "regardez", "regardent"], example: { fr: "Vous regardez un film.", en: "You are watching a movie." } },

  // -IR
  { id: "finir", infinitive: "finir", en: "to finish", group: "ir", pron: "fee-NEER", present: ["finis", "finis", "finit", "finissons", "finissez", "finissent"], example: { fr: "L'école finit à trois heures.", en: "School finishes at three o'clock." } },
  { id: "choisir", infinitive: "choisir", en: "to choose", group: "ir", pron: "shwah-ZEER", present: ["choisis", "choisis", "choisit", "choisissons", "choisissez", "choisissent"], example: { fr: "Tu choisis un livre.", en: "You choose a book." } },

  // -RE
  { id: "vendre", infinitive: "vendre", en: "to sell", group: "re", pron: "VAHN-druh", present: ["vends", "vends", "vend", "vendons", "vendez", "vendent"], example: { fr: "Elle vend des biscuits.", en: "She sells cookies." } },
  { id: "attendre", infinitive: "attendre", en: "to wait (for)", group: "re", pron: "ah-TAHN-druh", present: ["attends", "attends", "attend", "attendons", "attendez", "attendent"], example: { fr: "J'attends l'autobus.", en: "I am waiting for the bus." } },
];
