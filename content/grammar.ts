import type { GrammarLesson } from "./types";

/** Short grammar lessons with a quiz each. Questions are checked on the server. */
export const GRAMMAR: GrammarLesson[] = [
  {
    id: "articles",
    title: "Nouns and articles",
    titleFr: "Les noms et les articles",
    emoji: "📦",
    intro: "Every French noun is masculine or feminine. The little word before it (the article) tells you which.",
    points: [
      "« le » for masculine nouns, « la » for feminine nouns: le livre, la pomme.",
      "« l' » before a vowel or a silent h: l'école, l'hôpital.",
      "« les » for all plural nouns: les livres, les pommes.",
      "« un » (masculine) and « une » (feminine) mean a / an. « des » means some (plural).",
      "Most plurals just add an -s, which you don't pronounce.",
    ],
    table: {
      headers: ["", "Masculine", "Feminine", "Plural"],
      rows: [
        ["the", "le / l'", "la / l'", "les"],
        ["a / some", "un", "une", "des"],
      ],
    },
    examples: [
      { fr: "le chat, un chat", en: "the cat, a cat" },
      { fr: "la classe, une classe", en: "the class, a class" },
      { fr: "l'ami, les amis", en: "the friend, the friends" },
    ],
    questions: [
      { id: "1", question: "_____ pomme est rouge.", lang: "fr", choices: ["Le", "La", "Les"], answer: "La", explain: "Pomme is feminine, so it is « la pomme »." },
      { id: "2", question: "J'ai _____ chien.", lang: "fr", choices: ["un", "une", "des"], answer: "un", explain: "Chien is masculine and there is one, so « un chien »." },
      { id: "3", question: "Je vais à _____ école.", lang: "fr", choices: ["le", "la", "l'"], answer: "l'", explain: "École starts with a vowel, so la becomes « l' »: l'école." },
      { id: "4", question: "_____ crayons sont sur la table.", lang: "fr", choices: ["Le", "La", "Les"], answer: "Les", explain: "Crayons is plural, so it is « les »." },
      { id: "5", question: "Il y a _____ livres dans mon sac.", lang: "fr", choices: ["un", "une", "des"], answer: "des", explain: "« Des » is the plural of un / une: some books." },
    ],
  },
  {
    id: "pronouns",
    title: "Subject pronouns",
    titleFr: "Les pronoms sujets",
    emoji: "🙋",
    intro: "Pronouns replace a person or a thing: I, you, he, she, we, they.",
    points: [
      "« tu » is for one friend or family member. « vous » is for an adult you respect, or for a group.",
      "« il » replaces a masculine noun, « elle » a feminine noun (even things: la table → elle).",
      "« ils » is for a group of boys or a mixed group. « elles » is only for a group of girls.",
      "« on » often means « nous » when you talk: On va au parc ? (Shall we go to the park?)",
    ],
    table: {
      headers: ["", "Singular", "Plural"],
      rows: [
        ["1st", "je (I)", "nous (we)"],
        ["2nd", "tu (you)", "vous (you)"],
        ["3rd", "il / elle (he / she / it)", "ils / elles (they)"],
      ],
    },
    examples: [
      { fr: "Marie est gentille. Elle aime lire.", en: "Marie is kind. She likes to read." },
      { fr: "Madame, vous parlez anglais ?", en: "Ma'am, do you speak English?" },
      { fr: "Paul et Léa ? Ils sont à l'école.", en: "Paul and Léa? They are at school." },
    ],
    questions: [
      { id: "1", question: "Sophie et Emma → _____", lang: "fr", choices: ["ils", "elles", "nous"], answer: "elles", explain: "Two girls: « elles »." },
      { id: "2", question: "Paul et Marie → _____", lang: "fr", choices: ["ils", "elles", "vous"], answer: "ils", explain: "A mixed group of a boy and a girl takes « ils »." },
      { id: "3", question: "You talk to your teacher. You say:", lang: "en", choices: ["tu", "vous"], answer: "vous", explain: "Use « vous » to be polite with an adult like your teacher." },
      { id: "4", question: "Le chien → _____", lang: "fr", choices: ["il", "elle", "on"], answer: "il", explain: "Chien is masculine, so « il »." },
      { id: "5", question: "Toi et moi → _____", lang: "fr", choices: ["vous", "nous", "ils"], answer: "nous", explain: "You and me together = we = « nous »." },
    ],
  },
  {
    id: "adjectives",
    title: "Adjectives and agreement",
    titleFr: "Les adjectifs",
    emoji: "🎨",
    intro: "In French, an adjective matches its noun: masculine or feminine, singular or plural.",
    points: [
      "Feminine: usually add -e: petit → petite, vert → verte.",
      "Plural: usually add -s: petit → petits, petite → petites.",
      "Some change more: gentil → gentille, blanc → blanche, beau → belle.",
      "Most adjectives go after the noun: un chat noir. A few short ones go before: un grand chien, une petite maison.",
    ],
    table: {
      headers: ["", "Singular", "Plural"],
      rows: [
        ["Masculine", "petit", "petits"],
        ["Feminine", "petite", "petites"],
      ],
    },
    examples: [
      { fr: "un chandail vert, une robe verte", en: "a green sweater, a green dress" },
      { fr: "les petits chats", en: "the little cats" },
      { fr: "Ma sœur est gentille.", en: "My sister is kind." },
    ],
    questions: [
      { id: "1", question: "une robe _____ (vert)", lang: "fr", choices: ["vert", "verte", "verts"], answer: "verte", explain: "Robe is feminine, so add -e: « verte »." },
      { id: "2", question: "Les chats sont _____ (petit).", lang: "fr", choices: ["petit", "petite", "petits"], answer: "petits", explain: "Chats is masculine plural, so add -s: « petits »." },
      { id: "3", question: "Ma tante est très _____ (gentil).", lang: "fr", choices: ["gentil", "gentile", "gentille"], answer: "gentille", explain: "Gentil doubles the l in the feminine: « gentille »." },
      { id: "4", question: "Which is right?", lang: "en", choices: ["un chien grand", "un grand chien"], answer: "un grand chien", explain: "« Grand » is one of the short adjectives that go before the noun." },
      { id: "5", question: "des fleurs _____ (jaune)", lang: "fr", choices: ["jaune", "jaunes"], answer: "jaunes", explain: "Jaune already ends in -e, so the feminine is the same; just add -s for the plural." },
    ],
  },
  {
    id: "negation",
    title: "Saying no: ne... pas",
    titleFr: "La négation",
    emoji: "🚫",
    intro: "To make a sentence negative, put « ne » before the verb and « pas » after it.",
    points: [
      "Je joue → Je ne joue pas. (I don't play.)",
      "« ne » becomes « n' » before a vowel or a silent h: Il n'aime pas les épinards.",
      "After a negative, un / une / des usually become « de » (« d' » before a vowel): J'ai un chien → Je n'ai pas de chien.",
      "When people talk, they often drop the « ne »: J'aime pas ça. In writing, keep it!",
    ],
    examples: [
      { fr: "Je ne parle pas espagnol.", en: "I don't speak Spanish." },
      { fr: "Elle n'habite pas ici.", en: "She doesn't live here." },
      { fr: "Nous n'avons pas de devoirs.", en: "We don't have any homework." },
    ],
    questions: [
      { id: "1", question: "Je ne parle _____ anglais.", lang: "fr", choices: ["pas", "ne", "de"], answer: "pas", explain: "Ne goes before the verb and « pas » after it." },
      { id: "2", question: "Elle _____ aime pas le brocoli.", lang: "fr", choices: ["ne", "n'", "pas"], answer: "n'", explain: "Aime starts with a vowel, so ne becomes « n' »." },
      { id: "3", question: "Make it negative: « Tu joues. »", lang: "en", choices: ["Tu pas joues.", "Tu ne joues pas.", "Tu ne pas joues."], answer: "Tu ne joues pas.", explain: "Ne before the verb, pas after: « Tu ne joues pas »." },
      { id: "4", question: "J'ai un chat. → Je n'ai pas _____ chat.", lang: "fr", choices: ["un", "de", "le"], answer: "de", explain: "After pas, un / une / des become « de »." },
      { id: "5", question: "Nous _____ sommes pas fatigués.", lang: "fr", answer: "ne", explain: "Sommes starts with s (not a vowel), so it stays « ne »." },
    ],
  },
  {
    id: "questions",
    title: "Asking questions",
    titleFr: "Poser des questions",
    emoji: "❓",
    intro: "There are three easy ways to ask a yes/no question, and a few question words to learn.",
    points: [
      "Raise your voice at the end: Tu aimes le hockey ?",
      "Start with « Est-ce que »: Est-ce que tu aimes le hockey ?",
      "Swap the verb and the pronoun, with a hyphen: Aimes-tu le hockey ?",
      "Question words: qui (who), quoi / qu'est-ce que (what), où (where), quand (when), comment (how), pourquoi (why), combien (how many).",
      "In French writing, put a space before ? and !",
    ],
    examples: [
      { fr: "Où habites-tu ?", en: "Where do you live?" },
      { fr: "Est-ce que tu as un animal ?", en: "Do you have a pet?" },
      { fr: "Pourquoi es-tu triste ?", en: "Why are you sad?" },
    ],
    questions: [
      { id: "1", question: "_____ habites-tu ? — À Toronto.", lang: "fr", choices: ["Où", "Quand", "Qui"], answer: "Où", explain: "The answer is a place, so the question word is « où » (where)." },
      { id: "2", question: "_____ ça va ? — Ça va bien !", lang: "fr", choices: ["Pourquoi", "Comment", "Combien"], answer: "Comment", explain: "« Comment ça va ? » means How are you?" },
      { id: "3", question: "_____ est-ce que tu es content ? — Parce que c'est samedi !", lang: "fr", choices: ["Où", "Pourquoi", "Qui"], answer: "Pourquoi", explain: "« Parce que » (because) answers « pourquoi » (why)." },
      { id: "4", question: "_____ de frères as-tu ? — Deux.", lang: "fr", choices: ["Combien", "Comment", "Quand"], answer: "Combien", explain: "The answer is a number, so « combien » (how many)." },
      { id: "5", question: "Make a question: « Tu aimes le chocolat. »", lang: "en", choices: ["Est-ce que tu aimes le chocolat ?", "Est-ce tu aimes que le chocolat ?", "Tu est-ce que aimes le chocolat ?"], answer: "Est-ce que tu aimes le chocolat ?", explain: "« Est-ce que » goes at the start, then the normal sentence." },
    ],
  },
  {
    id: "prepositions",
    title: "Where is it? Prepositions",
    titleFr: "Les prépositions",
    emoji: "📍",
    intro: "Prepositions tell you where something is, or who you are with.",
    points: [
      "dans (in), sur (on), sous (under), devant (in front of), derrière (behind), à côté de (next to), avec (with), chez (at someone's home).",
      "à + le = au: Je vais au parc. à + les = aux: Je parle aux enfants.",
      "à la and à l' don't change: à la maison, à l'école.",
    ],
    examples: [
      { fr: "Le chat est sous la table.", en: "The cat is under the table." },
      { fr: "Je vais au parc avec mon ami.", en: "I am going to the park with my friend." },
      { fr: "Le livre est dans mon sac à dos.", en: "The book is in my backpack." },
    ],
    questions: [
      { id: "1", question: "Le chat est _____ la table. (under)", lang: "fr", choices: ["sur", "sous", "dans"], answer: "sous", explain: "« Sous » means under. « Sur » means on." },
      { id: "2", question: "Mon livre est _____ mon sac. (in)", lang: "fr", choices: ["dans", "sur", "avec"], answer: "dans", explain: "« Dans » means in or inside." },
      { id: "3", question: "Je vais _____ parc.", lang: "fr", choices: ["à le", "au", "à la"], answer: "au", explain: "Parc is masculine: à + le becomes « au »." },
      { id: "4", question: "Je joue _____ mes amis. (with)", lang: "fr", answer: "avec", explain: "« Avec » means with." },
      { id: "5", question: "Elle est _____ maison.", lang: "fr", choices: ["au", "à la", "aux"], answer: "à la", explain: "Maison is feminine: « à la » doesn't change." },
    ],
  },
];
