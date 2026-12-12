import type { Sentence, Topic, VocabItem } from "./types";

/**
 * Starter content for Grade 6 French (Ontario). Canadian usage where it
 * differs (le chandail, brun, bienvenue), with the France form accepted too.
 * Edit here; tests in tests/content.test.ts check the structure.
 */

export const TOPICS: Topic[] = [
  { id: "greetings", name: "Greetings", nameFr: "Les salutations", emoji: "👋" },
  { id: "family", name: "Family", nameFr: "La famille", emoji: "👨‍👩‍👧" },
  { id: "school", name: "School", nameFr: "L'école", emoji: "🏫" },
  { id: "colours", name: "Colours", nameFr: "Les couleurs", emoji: "🎨" },
  { id: "food", name: "Food", nameFr: "La nourriture", emoji: "🍎" },
  { id: "weather", name: "Weather", nameFr: "La météo", emoji: "⛅" },
];

export const VOCAB: VocabItem[] = [
  // Greetings
  { id: "gr-bonjour", topicId: "greetings", fr: "bonjour", en: "hello / good morning", pron: "bohn-ZHOOR", example: { fr: "Bonjour, madame !", en: "Hello, ma'am!" }, difficulty: 1 },
  { id: "gr-salut", topicId: "greetings", fr: "salut", en: "hi / bye (with friends)", pron: "sa-LEW", example: { fr: "Salut, Léa !", en: "Hi, Léa!" }, difficulty: 1 },
  { id: "gr-bonsoir", topicId: "greetings", fr: "bonsoir", en: "good evening", pron: "bohn-SWAR", example: { fr: "Bonsoir, tout le monde !", en: "Good evening, everyone!" }, difficulty: 1 },
  { id: "gr-aurevoir", topicId: "greetings", fr: "au revoir", en: "goodbye", pron: "oh ruh-VWAR", example: { fr: "Au revoir, à demain !", en: "Goodbye, see you tomorrow!" }, difficulty: 1 },
  { id: "gr-abientot", topicId: "greetings", fr: "à bientôt", en: "see you soon", pron: "ah byan-TOH", example: { fr: "Merci, à bientôt !", en: "Thanks, see you soon!" }, difficulty: 2 },
  { id: "gr-merci", topicId: "greetings", fr: "merci", en: "thank you", pron: "mehr-SEE", example: { fr: "Merci beaucoup !", en: "Thank you very much!" }, difficulty: 1 },
  { id: "gr-stp", topicId: "greetings", fr: "s'il te plaît", en: "please (to a friend)", pron: "seel tuh PLEH", example: { fr: "Un crayon, s'il te plaît.", en: "A pencil, please." }, difficulty: 2 },
  { id: "gr-svp", topicId: "greetings", fr: "s'il vous plaît", en: "please (polite, or to a group)", pron: "seel voo PLEH", example: { fr: "De l'eau, s'il vous plaît.", en: "Some water, please." }, difficulty: 2 },
  { id: "gr-derien", topicId: "greetings", fr: "de rien", en: "you're welcome", pron: "duh RYAN", example: { fr: "Merci ! — De rien !", en: "Thanks! — You're welcome!" }, difficulty: 1, accepted: ["bienvenue"], note: "In Canada people also say « bienvenue »." },
  { id: "gr-excuse", topicId: "greetings", fr: "excuse-moi", en: "excuse me (to a friend)", pron: "ex-KEWZ mwah", example: { fr: "Excuse-moi, où est la classe ?", en: "Excuse me, where is the classroom?" }, difficulty: 2, accepted: ["excusez-moi"] },
  { id: "gr-cava", topicId: "greetings", fr: "comment ça va", en: "how are you?", pron: "koh-MAHN sah VAH", example: { fr: "Salut ! Comment ça va ?", en: "Hi! How are you?" }, difficulty: 1, accepted: ["ça va"] },
  { id: "gr-vabien", topicId: "greetings", fr: "ça va bien", en: "I'm doing well", pron: "sah vah BYAN", example: { fr: "Ça va bien, merci !", en: "I'm doing well, thanks!" }, difficulty: 1 },

  // Family
  { id: "fa-famille", topicId: "family", fr: "la famille", en: "the family", pron: "lah fah-MEE", example: { fr: "J'aime ma famille.", en: "I love my family." }, difficulty: 1 },
  { id: "fa-mere", topicId: "family", fr: "la mère", en: "the mother", pron: "lah MEHR", example: { fr: "Ma mère est gentille.", en: "My mother is kind." }, difficulty: 1, accepted: ["la maman"] },
  { id: "fa-pere", topicId: "family", fr: "le père", en: "the father", pron: "luh PEHR", example: { fr: "Mon père fait la cuisine.", en: "My father does the cooking." }, difficulty: 1, accepted: ["le papa"] },
  { id: "fa-soeur", topicId: "family", fr: "la sœur", en: "the sister", pron: "lah SUHR", example: { fr: "Ma sœur a dix ans.", en: "My sister is ten years old." }, difficulty: 1 },
  { id: "fa-frere", topicId: "family", fr: "le frère", en: "the brother", pron: "luh FREHR", example: { fr: "Mon frère joue au hockey.", en: "My brother plays hockey." }, difficulty: 1 },
  { id: "fa-grandmere", topicId: "family", fr: "la grand-mère", en: "the grandmother", pron: "lah grahn-MEHR", example: { fr: "Ma grand-mère habite à Montréal.", en: "My grandmother lives in Montreal." }, difficulty: 2 },
  { id: "fa-grandpere", topicId: "family", fr: "le grand-père", en: "the grandfather", pron: "luh grahn-PEHR", example: { fr: "Mon grand-père aime lire.", en: "My grandfather likes to read." }, difficulty: 2 },
  { id: "fa-oncle", topicId: "family", fr: "l'oncle", en: "the uncle", pron: "LOHN-kl", example: { fr: "Mon oncle est très drôle.", en: "My uncle is very funny." }, difficulty: 2 },
  { id: "fa-tante", topicId: "family", fr: "la tante", en: "the aunt", pron: "lah TAHNT", example: { fr: "Ma tante a un chien.", en: "My aunt has a dog." }, difficulty: 2 },
  { id: "fa-cousin", topicId: "family", fr: "le cousin", en: "the cousin (boy)", pron: "luh koo-ZAN", example: { fr: "Mon cousin s'appelle Noah.", en: "My cousin's name is Noah." }, difficulty: 2, note: "A girl cousin is « la cousine »." },
  { id: "fa-parents", topicId: "family", fr: "les parents", en: "the parents", pron: "lay pah-RAHN", example: { fr: "Mes parents travaillent.", en: "My parents work." }, difficulty: 1 },
  { id: "fa-bebe", topicId: "family", fr: "le bébé", en: "the baby", pron: "luh bay-BAY", example: { fr: "Le bébé dort.", en: "The baby is sleeping." }, difficulty: 1 },

  // School
  { id: "sc-ecole", topicId: "school", fr: "l'école", en: "the school", pron: "lay-KOHL", example: { fr: "Je vais à l'école à pied.", en: "I walk to school." }, difficulty: 1 },
  { id: "sc-classe", topicId: "school", fr: "la classe", en: "the class / classroom", pron: "lah KLAHS", example: { fr: "Ma classe est grande.", en: "My classroom is big." }, difficulty: 1 },
  { id: "sc-prof", topicId: "school", fr: "l'enseignant", en: "the teacher (man)", pron: "lahn-say-NYAHN", example: { fr: "L'enseignant est sympathique.", en: "The teacher is nice." }, difficulty: 3, accepted: ["le professeur", "le prof"], note: "A woman teacher is « l'enseignante »." },
  { id: "sc-crayon", topicId: "school", fr: "le crayon", en: "the pencil", pron: "luh kray-YOHN", example: { fr: "J'ai un crayon jaune.", en: "I have a yellow pencil." }, difficulty: 1 },
  { id: "sc-stylo", topicId: "school", fr: "le stylo", en: "the pen", pron: "luh stee-LOH", example: { fr: "Le stylo est bleu.", en: "The pen is blue." }, difficulty: 1 },
  { id: "sc-efface", topicId: "school", fr: "la gomme à effacer", en: "the eraser", pron: "lah GOHM ah eh-fah-SAY", example: { fr: "Où est ma gomme à effacer ?", en: "Where is my eraser?" }, difficulty: 2, accepted: ["l'efface", "la gomme"], note: "In Canada you will also hear « l'efface »." },
  { id: "sc-livre", topicId: "school", fr: "le livre", en: "the book", pron: "luh LEEVR", example: { fr: "Je lis un livre.", en: "I am reading a book." }, difficulty: 1 },
  { id: "sc-cahier", topicId: "school", fr: "le cahier", en: "the notebook", pron: "luh kah-YAY", example: { fr: "Écris dans ton cahier.", en: "Write in your notebook." }, difficulty: 2 },
  { id: "sc-regle", topicId: "school", fr: "la règle", en: "the ruler", pron: "lah REH-gl", example: { fr: "La règle est longue.", en: "The ruler is long." }, difficulty: 2 },
  { id: "sc-sacados", topicId: "school", fr: "le sac à dos", en: "the backpack", pron: "luh sak ah DOH", example: { fr: "Mon sac à dos est lourd.", en: "My backpack is heavy." }, difficulty: 2 },
  { id: "sc-devoirs", topicId: "school", fr: "les devoirs", en: "the homework", pron: "lay duh-VWAR", example: { fr: "J'ai beaucoup de devoirs.", en: "I have a lot of homework." }, difficulty: 2 },
  { id: "sc-biblio", topicId: "school", fr: "la bibliothèque", en: "the library", pron: "lah bee-blee-oh-TEK", example: { fr: "La bibliothèque est calme.", en: "The library is quiet." }, difficulty: 3 },

  // Colours (typed answers accept the feminine form too)
  { id: "co-rouge", topicId: "colours", fr: "rouge", en: "red", pron: "ROOZH", example: { fr: "La pomme est rouge.", en: "The apple is red." }, difficulty: 1 },
  { id: "co-bleu", topicId: "colours", fr: "bleu", en: "blue", pron: "BLUH", example: { fr: "Le ciel est bleu.", en: "The sky is blue." }, difficulty: 1, accepted: ["bleue"] },
  { id: "co-vert", topicId: "colours", fr: "vert", en: "green", pron: "VEHR", example: { fr: "L'herbe est verte.", en: "The grass is green." }, difficulty: 1, accepted: ["verte"] },
  { id: "co-jaune", topicId: "colours", fr: "jaune", en: "yellow", pron: "ZHOHN", example: { fr: "Le soleil est jaune.", en: "The sun is yellow." }, difficulty: 1 },
  { id: "co-noir", topicId: "colours", fr: "noir", en: "black", pron: "NWAR", example: { fr: "Mon chat est noir.", en: "My cat is black." }, difficulty: 1, accepted: ["noire"] },
  { id: "co-blanc", topicId: "colours", fr: "blanc", en: "white", pron: "BLAHN", example: { fr: "La neige est blanche.", en: "The snow is white." }, difficulty: 2, accepted: ["blanche"], note: "Feminine form: « blanche »." },
  { id: "co-orange", topicId: "colours", fr: "orange", en: "orange", pron: "oh-RAHNZH", example: { fr: "La citrouille est orange.", en: "The pumpkin is orange." }, difficulty: 1 },
  { id: "co-violet", topicId: "colours", fr: "violet", en: "purple", pron: "vee-oh-LEH", example: { fr: "J'ai un sac violet.", en: "I have a purple bag." }, difficulty: 2, accepted: ["violette", "mauve"], note: "In Canada « mauve » is also used for purple." },
  { id: "co-rose", topicId: "colours", fr: "rose", en: "pink", pron: "ROHZ", example: { fr: "La fleur est rose.", en: "The flower is pink." }, difficulty: 1 },
  { id: "co-gris", topicId: "colours", fr: "gris", en: "grey", pron: "GREE", example: { fr: "Le nuage est gris.", en: "The cloud is grey." }, difficulty: 1, accepted: ["grise"] },
  { id: "co-brun", topicId: "colours", fr: "brun", en: "brown", pron: "BRUHN", example: { fr: "Mon chien est brun.", en: "My dog is brown." }, difficulty: 2, accepted: ["brune", "marron"], note: "In France people often say « marron »." },

  // Food
  { id: "fo-pomme", topicId: "food", fr: "la pomme", en: "the apple", pron: "lah POHM", example: { fr: "Je mange une pomme.", en: "I am eating an apple." }, difficulty: 1 },
  { id: "fo-banane", topicId: "food", fr: "la banane", en: "the banana", pron: "lah bah-NAHN", example: { fr: "La banane est jaune.", en: "The banana is yellow." }, difficulty: 1 },
  { id: "fo-pain", topicId: "food", fr: "le pain", en: "the bread", pron: "luh PAN", example: { fr: "J'achète du pain.", en: "I am buying some bread." }, difficulty: 1 },
  { id: "fo-fromage", topicId: "food", fr: "le fromage", en: "the cheese", pron: "luh froh-MAHZH", example: { fr: "J'aime le fromage.", en: "I like cheese." }, difficulty: 1 },
  { id: "fo-lait", topicId: "food", fr: "le lait", en: "the milk", pron: "luh LEH", example: { fr: "Je bois du lait.", en: "I drink milk." }, difficulty: 1 },
  { id: "fo-eau", topicId: "food", fr: "l'eau", en: "the water", pron: "LOH", example: { fr: "L'eau est froide.", en: "The water is cold." }, difficulty: 1 },
  { id: "fo-jus", topicId: "food", fr: "le jus", en: "the juice", pron: "luh ZHEW", example: { fr: "Un jus d'orange, s'il vous plaît.", en: "An orange juice, please." }, difficulty: 1 },
  { id: "fo-poulet", topicId: "food", fr: "le poulet", en: "the chicken", pron: "luh poo-LEH", example: { fr: "Le poulet est délicieux.", en: "The chicken is delicious." }, difficulty: 2 },
  { id: "fo-riz", topicId: "food", fr: "le riz", en: "the rice", pron: "luh REE", example: { fr: "Nous mangeons du riz.", en: "We are eating rice." }, difficulty: 2 },
  { id: "fo-legumes", topicId: "food", fr: "les légumes", en: "the vegetables", pron: "lay lay-GEWM", example: { fr: "Les légumes sont bons pour la santé.", en: "Vegetables are good for your health." }, difficulty: 2 },
  { id: "fo-gateau", topicId: "food", fr: "le gâteau", en: "the cake", pron: "luh gah-TOH", example: { fr: "Le gâteau au chocolat est mon préféré.", en: "Chocolate cake is my favourite." }, difficulty: 2 },
  { id: "fo-oeuf", topicId: "food", fr: "l'œuf", en: "the egg", pron: "LUHF", example: { fr: "Je mange un œuf.", en: "I am eating an egg." }, difficulty: 2 },

  // Weather
  { id: "we-beau", topicId: "weather", fr: "il fait beau", en: "the weather is nice", pron: "eel feh BOH", example: { fr: "Aujourd'hui, il fait beau !", en: "Today, the weather is nice!" }, difficulty: 1 },
  { id: "we-chaud", topicId: "weather", fr: "il fait chaud", en: "it is hot", pron: "eel feh SHOH", example: { fr: "En juillet, il fait chaud.", en: "In July, it is hot." }, difficulty: 1 },
  { id: "we-froid", topicId: "weather", fr: "il fait froid", en: "it is cold", pron: "eel feh FRWAH", example: { fr: "En janvier, il fait froid.", en: "In January, it is cold." }, difficulty: 1 },
  { id: "we-pleut", topicId: "weather", fr: "il pleut", en: "it is raining", pron: "eel PLUH", example: { fr: "Il pleut, prends ton parapluie !", en: "It's raining, take your umbrella!" }, difficulty: 1 },
  { id: "we-neige", topicId: "weather", fr: "il neige", en: "it is snowing", pron: "eel NEHZH", example: { fr: "Il neige beaucoup ce matin.", en: "It is snowing a lot this morning." }, difficulty: 1 },
  { id: "we-soleil", topicId: "weather", fr: "il fait soleil", en: "it is sunny", pron: "eel feh soh-LAY", example: { fr: "Il fait soleil au parc.", en: "It is sunny at the park." }, difficulty: 2, accepted: ["il fait du soleil", "il y a du soleil"] },
  { id: "we-vent", topicId: "weather", fr: "il vente", en: "it is windy", pron: "eel VAHNT", example: { fr: "Il vente fort aujourd'hui.", en: "It is very windy today." }, difficulty: 2, accepted: ["il fait du vent", "il y a du vent"], note: "« Il vente » is common in Canada; « il fait du vent » is also correct." },
  { id: "we-nuage", topicId: "weather", fr: "le nuage", en: "the cloud", pron: "luh new-AHZH", example: { fr: "Il y a un gros nuage.", en: "There is a big cloud." }, difficulty: 2 },
  { id: "we-pluie", topicId: "weather", fr: "la pluie", en: "the rain", pron: "lah PLWEE", example: { fr: "J'aime le bruit de la pluie.", en: "I like the sound of the rain." }, difficulty: 2 },
  { id: "we-neigeN", topicId: "weather", fr: "la neige", en: "the snow", pron: "lah NEHZH", example: { fr: "La neige est blanche.", en: "The snow is white." }, difficulty: 1 },
  { id: "we-tempete", topicId: "weather", fr: "la tempête", en: "the storm", pron: "lah tahm-PET", example: { fr: "La tempête arrive ce soir.", en: "The storm is coming tonight." }, difficulty: 3 },
  { id: "we-temps", topicId: "weather", fr: "le temps", en: "the weather", pron: "luh TAHN", example: { fr: "Quel temps fait-il ?", en: "What's the weather like?" }, difficulty: 2 },
];

export const SENTENCES: Sentence[] = [
  // Greetings
  { id: "gr-s1", topicId: "greetings", fr: "Je m'appelle Sam.", en: "My name is Sam.", keyWords: ["je m'appelle"], grammarNote: "Use « je m'appelle » to say your name. It means \"I call myself\".", blank: "m'appelle" },
  { id: "gr-s2", topicId: "greetings", fr: "Comment t'appelles-tu ?", en: "What is your name?", keyWords: ["comment", "t'appelles-tu"], grammarNote: "This is the friendly way to ask a name. With an adult, say « Comment vous appelez-vous ? »", blank: "Comment" },
  { id: "gr-s3", topicId: "greetings", fr: "Ça va très bien, merci.", en: "I'm doing very well, thank you.", keyWords: ["ça va", "très bien", "merci"], grammarNote: "« Très » means \"very\" and goes before the word it describes.", blank: "très" },
  { id: "gr-s4", topicId: "greetings", fr: "Bonjour, je suis ton nouvel ami.", en: "Hello, I am your new friend.", keyWords: ["je suis", "ami"], grammarNote: "« Je suis » means \"I am\". It comes from the verb « être » (to be).", blank: "suis" },
  { id: "gr-s5", topicId: "greetings", fr: "À demain, mon ami !", en: "See you tomorrow, my friend!", keyWords: ["à demain", "ami"], grammarNote: "« À » + a time means \"see you…\": à demain, à bientôt, à lundi.", blank: "demain" },

  // Family
  { id: "fa-s1", topicId: "family", fr: "J'ai un frère et une sœur.", en: "I have a brother and a sister.", keyWords: ["j'ai", "frère", "sœur"], grammarNote: "Use « un » before masculine nouns and « une » before feminine nouns.", blank: "sœur" },
  { id: "fa-s2", topicId: "family", fr: "Ma mère s'appelle Julie.", en: "My mother's name is Julie.", keyWords: ["ma mère", "s'appelle"], grammarNote: "« Ma » is used before feminine nouns, « mon » before masculine nouns.", blank: "mère" },
  { id: "fa-s3", topicId: "family", fr: "Mon grand-père habite à Ottawa.", en: "My grandfather lives in Ottawa.", keyWords: ["grand-père", "habite"], grammarNote: "Use « à » before the name of a city: à Ottawa, à Toronto.", blank: "habite" },
  { id: "fa-s4", topicId: "family", fr: "Nous sommes quatre dans ma famille.", en: "There are four of us in my family.", keyWords: ["nous sommes", "famille"], grammarNote: "« Nous sommes » means \"we are\" (verb « être »).", blank: "famille" },
  { id: "fa-s5", topicId: "family", fr: "Mes cousins sont gentils.", en: "My cousins are kind.", keyWords: ["mes", "cousins", "gentils"], grammarNote: "« Mes » is for plural nouns. Adjectives add -s in the plural: gentil → gentils.", blank: "gentils" },

  // School
  { id: "sc-s1", topicId: "school", fr: "J'ai besoin d'un crayon.", en: "I need a pencil.", keyWords: ["j'ai besoin de", "crayon"], grammarNote: "« Avoir besoin de » means \"to need\". De + un becomes « d'un ».", blank: "crayon" },
  { id: "sc-s2", topicId: "school", fr: "Ouvrez vos livres, s'il vous plaît.", en: "Open your books, please.", keyWords: ["ouvrez", "livres"], grammarNote: "Teachers use the « vous » form when they speak to the whole class.", blank: "livres" },
  { id: "sc-s3", topicId: "school", fr: "Je fais mes devoirs après l'école.", en: "I do my homework after school.", keyWords: ["je fais", "devoirs", "après"], grammarNote: "« Faire » (to do/make) is irregular: je fais, tu fais, il fait.", blank: "devoirs" },
  { id: "sc-s4", topicId: "school", fr: "Où est la bibliothèque ?", en: "Where is the library?", keyWords: ["où", "est"], grammarNote: "« Où » means \"where\". Don't forget the accent: « ou » without it means \"or\".", blank: "Où" },
  { id: "sc-s5", topicId: "school", fr: "Mon sac à dos est bleu.", en: "My backpack is blue.", keyWords: ["sac à dos", "bleu"], grammarNote: "In French, most colours come after the noun.", blank: "bleu" },

  // Colours
  { id: "co-s1", topicId: "colours", fr: "Le ciel est bleu.", en: "The sky is blue.", keyWords: ["ciel", "bleu"], grammarNote: "« Le ciel » is masculine, so the colour stays « bleu ».", blank: "bleu" },
  { id: "co-s2", topicId: "colours", fr: "Ma maison est blanche.", en: "My house is white.", keyWords: ["maison", "blanche"], grammarNote: "« La maison » is feminine, so « blanc » becomes « blanche ».", blank: "blanche" },
  { id: "co-s3", topicId: "colours", fr: "Il porte un chandail rouge.", en: "He is wearing a red sweater.", keyWords: ["porte", "chandail", "rouge"], grammarNote: "Colours ending in -e (rouge, jaune, rose) are the same for masculine and feminine.", blank: "rouge" },
  { id: "co-s4", topicId: "colours", fr: "Les bananes sont jaunes.", en: "Bananas are yellow.", keyWords: ["bananes", "jaunes"], grammarNote: "With a plural noun, the colour adds -s: jaune → jaunes.", blank: "jaunes" },
  { id: "co-s5", topicId: "colours", fr: "J'ai une robe verte.", en: "I have a green dress.", keyWords: ["robe", "verte"], grammarNote: "« La robe » is feminine, so « vert » becomes « verte ».", blank: "verte" },

  // Food
  { id: "fo-s1", topicId: "food", fr: "J'ai faim !", en: "I'm hungry!", keyWords: ["j'ai faim"], grammarNote: "French says \"I have hunger\": avoir faim. Also: avoir soif (to be thirsty).", blank: "faim" },
  { id: "fo-s2", topicId: "food", fr: "Je voudrais un verre de lait, s'il vous plaît.", en: "I would like a glass of milk, please.", keyWords: ["je voudrais", "verre", "lait"], grammarNote: "« Je voudrais » (I would like) is the polite way to ask for something.", blank: "voudrais" },
  { id: "fo-s3", topicId: "food", fr: "Je n'aime pas le fromage.", en: "I don't like cheese.", keyWords: ["ne… pas", "aime"], grammarNote: "To say \"not\", put « ne » before the verb and « pas » after it. « ne » becomes « n' » before a vowel.", blank: "pas" },
  { id: "fo-s4", topicId: "food", fr: "Le gâteau est délicieux.", en: "The cake is delicious.", keyWords: ["gâteau", "délicieux"], grammarNote: "« Délicieux » becomes « délicieuse » with a feminine noun: la soupe est délicieuse.", blank: "délicieux" },
  { id: "fo-s5", topicId: "food", fr: "Nous mangeons de la soupe.", en: "We are eating soup.", keyWords: ["nous mangeons", "de la"], grammarNote: "« De la », « du » and « des » mean \"some\". French needs them where English often says nothing.", blank: "soupe" },

  // Weather
  { id: "we-s1", topicId: "weather", fr: "Quel temps fait-il aujourd'hui ?", en: "What's the weather like today?", keyWords: ["quel temps", "aujourd'hui"], grammarNote: "Weather in French usually uses « il fait »: il fait beau, il fait froid.", blank: "temps" },
  { id: "we-s2", topicId: "weather", fr: "Il fait froid en hiver.", en: "It is cold in winter.", keyWords: ["il fait froid", "en hiver"], grammarNote: "Use « en » with seasons: en été, en automne, en hiver. But: au printemps.", blank: "froid" },
  { id: "we-s3", topicId: "weather", fr: "Il neige beaucoup au Canada.", en: "It snows a lot in Canada.", keyWords: ["il neige", "beaucoup"], grammarNote: "« Au Canada » because Canada is masculine: à + le = au.", blank: "neige" },
  { id: "we-s4", topicId: "weather", fr: "Aujourd'hui, il pleut.", en: "Today, it is raining.", keyWords: ["aujourd'hui", "il pleut"], grammarNote: "« Il pleut » comes from the verb « pleuvoir » (to rain).", blank: "pleut" },
  { id: "we-s5", topicId: "weather", fr: "En été, il fait chaud.", en: "In summer, it is hot.", keyWords: ["en été", "il fait chaud"], grammarNote: "« Chaud » means hot. « Froid » means cold.", blank: "chaud" },
];
