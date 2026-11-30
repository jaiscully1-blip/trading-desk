// GOAT mentality library: quotes and scripture, each copied word for word from a public-domain text by script, not typed
// from memory (2026-11-30). Scripture: Douay-Rheims Bible, Challoner revision (drbo.org); prayers are verses of scripture
// only. Quotes: Marcus Aurelius, Meditations (George Long translation, 1862; MIT Internet Classics Archive), Seneca, Moral
// Letters to Lucilius (Richard M. Gummere translation; Wikisource), Thomas à Kempis, The Imitation of Christ (Wikisource).
// Not included: Epictetus and Jesse Livermore (no checkable public-domain copy reachable on 2026-11-30). Not advice.

export interface Quote { text: string; by: string; src: string; tag: 'stoic' | 'monk' | 'trader' }
export type Moment = 'morning' | 'open' | 'anxious' | 'greed' | 'loss' | 'evening';
export interface Verse { ref: string; text: string; moment: Moment }

export const MOMENTS: { id: Moment; label: string }[] = [
  { id: 'morning', label: 'Morning' }, { id: 'open', label: 'Before the open' }, { id: 'anxious', label: 'When anxious' },
  { id: 'greed', label: 'Greed and patience' }, { id: 'loss', label: 'After a loss' }, { id: 'evening', label: 'Evening' },
];

export const QUOTES: Quote[] = [
  { text: "Begin the morning by saying to thyself, I shall meet with the busy-body, the ungrateful, arrogant, deceitful, envious, unsocial.", by: 'Marcus Aurelius', src: 'Meditations II (George Long tr.)', tag: 'stoic' },
  { text: "Do not act as if thou wert going to live ten thousand years. Death hangs over thee.", by: 'Marcus Aurelius', src: 'Meditations IV (George Long tr.)', tag: 'stoic' },
  { text: "Take away thy opinion, and then there is taken away the complaint, \"I have been harmed.\" Take away the complaint, \"I have been harmed,\" and the harm is taken away.", by: 'Marcus Aurelius', src: 'Meditations IV (George Long tr.)', tag: 'stoic' },
  { text: "The universe is transformation: life is opinion.", by: 'Marcus Aurelius', src: 'Meditations IV (George Long tr.)', tag: 'stoic' },
  { text: "Confine thyself to the present.", by: 'Marcus Aurelius', src: 'Meditations VII (George Long tr.)', tag: 'stoic' },
  { text: "If thou art pained by any external thing, it is not this thing that disturbs thee, but thy own judgement about it.", by: 'Marcus Aurelius', src: 'Meditations VIII (George Long tr.)', tag: 'stoic' },
  { text: "No longer talk at all about the kind of man that a good man ought to be, but be such.", by: 'Marcus Aurelius', src: 'Meditations X (George Long tr.)', tag: 'stoic' },
  { text: "How much trouble he avoids who does not look to see what his neighbour says or does or thinks, but only to what he does himself, that it may be just and pure", by: 'Marcus Aurelius', src: 'Meditations IV (George Long tr.)', tag: 'stoic' },
  { text: "Be like the promontory against which the waves continually break, but it stands firm and tames the fury of the water around it.", by: 'Marcus Aurelius', src: 'Meditations IV (George Long tr.)', tag: 'stoic' },
  { text: "Always bear this in mind; and another thing too, that very little indeed is necessary for living a happy life.", by: 'Marcus Aurelius', src: 'Meditations VII (George Long tr.)', tag: 'stoic' },
  { text: "Let not future things disturb thee, for thou wilt come to them, if it shall be necessary, having with thee the same reason which now thou usest for present things.", by: 'Marcus Aurelius', src: 'Meditations VII (George Long tr.)', tag: 'stoic' },
  { text: "Such as are thy habitual thoughts, such also will be the character of thy mind; for the soul is dyed by the thoughts.", by: 'Marcus Aurelius', src: 'Meditations V (George Long tr.)', tag: 'stoic' },
  { text: "If it is not right, do not do it: if it is not true, do not say it.", by: 'Marcus Aurelius', src: 'Meditations XII (George Long tr.)', tag: 'stoic' },
  { text: "The best way of avenging thyself is not to become like the wrong doer.", by: 'Marcus Aurelius', src: 'Meditations VI (George Long tr.)', tag: 'stoic' },
  { text: "When thou hast been compelled by circumstances to be disturbed in a manner, quickly return to thyself and do not continue out of tune longer than the compulsion lasts", by: 'Marcus Aurelius', src: 'Meditations VI (George Long tr.)', tag: 'stoic' },
  { text: "Truly, at the day of judgment we shall not be examined as to what we have read, but as to what we have done; not as to how well we have spoken, but as to how religiously we have lived.", by: 'Thomas à Kempis', src: 'The Imitation of Christ I.3', tag: 'monk' },
  { text: "If every year we could root out one vice, we should sooner become perfect men.", by: 'Thomas à Kempis', src: 'The Imitation of Christ I.11', tag: 'monk' },
  { text: "Resist thy inclination in the very beginning, and unlearn evil habits, lest perhaps by little and little they draw thee to greater difficulty.", by: 'Thomas à Kempis', src: 'The Imitation of Christ I.11', tag: 'monk' },
  { text: "Occasions of adversity soonest discover how great virtue or strength each one hath.", by: 'Thomas à Kempis', src: 'The Imitation of Christ I.16', tag: 'monk' },
  { text: "For occasions do not make a man frail, but they shew what he is.", by: 'Thomas à Kempis', src: 'The Imitation of Christ I.16', tag: 'monk' },
  { text: "First, keep thyself in peace, and then thou shalt be able to keep peace among others.", by: 'Thomas à Kempis', src: 'The Imitation of Christ II.3', tag: 'monk' },
  { text: "Of two evils the less is always to be chosen.", by: 'Thomas à Kempis', src: 'The Imitation of Christ III.12', tag: 'monk' },
  { text: "Without labour there is no rest, nor without fighting can the victory be won.", by: 'Thomas à Kempis', src: 'The Imitation of Christ III.19', tag: 'monk' },
  { text: "If thou perfectly overcome thyself, thou shalt very easily bring all else under the yoke.", by: 'Thomas à Kempis', src: 'The Imitation of Christ III.53', tag: 'monk' },
  { text: "While we are postponing, life speeds by.", by: 'Seneca', src: 'Moral Letters 1 (Gummere tr.)', tag: 'stoic' },
  { text: "The primary indication, to my thinking, of a well-ordered mind is a man’s ability to remain in one place and linger in his own company.", by: 'Seneca', src: 'Moral Letters 2 (Gummere tr.)', tag: 'stoic' },
  { text: "Everywhere means nowhere.", by: 'Seneca', src: 'Moral Letters 2 (Gummere tr.)', tag: 'stoic' },
  { text: "It is not the man who has too little, but the man who craves more, that is poor.", by: 'Seneca', src: 'Moral Letters 2 (Gummere tr.)', tag: 'stoic' },
  { text: "Each day acquire something that will fortify you against poverty, against death, indeed against other misfortunes as well; and after you have run over many thoughts, select one to be thoroughly digested that day.", by: 'Seneca', src: 'Moral Letters 2 (Gummere tr.)', tag: 'stoic' },
  { text: "Withdraw into yourself, as far as you can. Associate with those who will make a better man of you.", by: 'Seneca', src: 'Moral Letters 7 (Gummere tr.)', tag: 'stoic' },
  { text: "There are more things, Lucilius, likely to frighten us than there are to crush us; we suffer more often in imagination than in reality.", by: 'Seneca', src: 'Moral Letters 13 (Gummere tr.)', tag: 'stoic' },
  { text: "Accordingly, some things torment us more than they ought; some torment us before they ought; and some torment us when they ought not to torment us at all.", by: 'Seneca', src: 'Moral Letters 13 (Gummere tr.)', tag: 'stoic' },
  { text: "You need a change of soul rather than a change of climate.", by: 'Seneca', src: 'Moral Letters 28 (Gummere tr.)', tag: 'stoic' },
  { text: "Lay hold of to-day’s task, and you will not need to depend so much upon to-morrow’s.", by: 'Seneca', src: 'Moral Letters 1 (Gummere tr.)', tag: 'stoic' },
  { text: "Nature’s wants are slight; the demands of opinion are boundless.", by: 'Seneca', src: 'Moral Letters 16 (Gummere tr.)', tag: 'stoic' },
];
/** Checked against drbo.org (Douay-Rheims Bible, Challoner revision) on 2026-11-30. Psalm numbers follow the Douay-Rheims. */
export const VERSES: Verse[] = [
  { ref: "Psalm 5:4", moment: 'morning', text: "For to thee will I pray: O Lord, in the morning thou shalt hear my voice." },
  { ref: "Psalm 117:24", moment: 'morning', text: "This is the day which the Lord hath made: let us be glad and rejoice therein." },
  { ref: "Lamentations 3:22-23", moment: 'morning', text: "The mercies of the Lord that we are not consumed: because his commiserations have not failed. They are new every morning, great is thy faithfulness." },
  { ref: "Matthew 6:9-13", moment: 'morning', text: "Thus therefore shall you pray: Our Father who art in heaven, hallowed be thy name. Thy kingdom come. Thy will be done on earth as it is in heaven. Give us this day our supersubstantial bread. And forgive us our debts, as we also forgive our debtors. And lead us not into temptation. But deliver us from evil. Amen." },
  { ref: "Psalm 142:8", moment: 'morning', text: "Cause me to hear thy mercy in the morning; for in thee have I hoped. Make the way known to me, wherein I should walk: for I have lifted up my soul to thee." },
  { ref: "Proverbs 16:3", moment: 'open', text: "Lay open thy works to the Lord: and thy thoughts shall be directed." },
  { ref: "Proverbs 3:5-6", moment: 'open', text: "Have confidence in the Lord with all thy heart, and lean not upon thy own prudence. In all thy ways think on him, and he will direct thy steps." },
  { ref: "Colossians 3:23-24", moment: 'open', text: "Whatsoever you do, do it from the heart, as to the Lord, and not to men: Knowing that you shall receive of the Lord the reward of inheritance. Serve ye the Lord Christ." },
  { ref: "Josue 1:9", moment: 'open', text: "Behold I command thee, take courage, and be strong. Fear not and be not dismayed: because the Lord thy God is with thee in all things whatsoever thou shalt go to." },
  { ref: "Psalm 89:17", moment: 'open', text: "And let the brightness of the Lord our God be upon us: and direct thou the works of our hands over us; yea, the work of our hands do thou direct." },
  { ref: "Philippians 4:6-7", moment: 'anxious', text: "Be nothing solicitous; but in every thing, by prayer and supplication, with thanksgiving, let your petitions be made known to God. And the peace of God, which surpasseth all understanding, keep your hearts and minds in Christ Jesus." },
  { ref: "Matthew 6:34", moment: 'anxious', text: "Be not therefore solicitous for tomorrow; for the morrow will be solicitous for itself. Sufficient for the day is the evil thereof." },
  { ref: "1 Peter 5:7", moment: 'anxious', text: "Casting all your care upon him, for he hath care of you." },
  { ref: "Psalm 54:23", moment: 'anxious', text: "Cast thy care upon the Lord, and he shall sustain thee: he shall not suffer the just to waver for ever." },
  { ref: "Isaias 41:10", moment: 'anxious', text: "Fear not, for I am with thee: turn not aside, for I am thy God: I have strengthened thee, and have helped thee, and the right hand of my just one hath upheld thee." },
  { ref: "John 14:27", moment: 'anxious', text: "Peace I leave with you, my peace I give unto you: not as the world giveth, do I give unto you. Let not your heart be troubled, nor let it be afraid." },
  { ref: "Matthew 11:28", moment: 'anxious', text: "Come to me, all you that labour, and are burdened, and I will refresh you." },
  { ref: "Proverbs 13:11", moment: 'greed', text: "Substance got in haste shall be diminished: but that which by little and little is gathered with the hand shall increase." },
  { ref: "Proverbs 16:32", moment: 'greed', text: "The patient man is better than the valiant: and he that ruleth his spirit than he that taketh cities." },
  { ref: "Proverbs 21:5", moment: 'greed', text: "The thoughts of the industrious always bring forth abundance: but every sluggard is always in want." },
  { ref: "Proverbs 28:20", moment: 'greed', text: "A faithful man shall be much praised: but he that maketh haste to be rich, shall not be innocent." },
  { ref: "Ecclesiastes 5:9", moment: 'greed', text: "A covetous man shall not be satisfied with money: and he that loveth riches shall reap no fruit from them: so this also is vanity." },
  { ref: "Hebrews 13:5", moment: 'greed', text: "Let your manners be without covetousness, contented with such things as you have; for he hath said: I will not leave thee, neither will I forsake thee." },
  { ref: "Luke 12:15", moment: 'greed', text: "And he said to them: Take heed and beware of all covetousness; for a man's life doth not consist in the abundance of things which he possesseth." },
  { ref: "James 1:19", moment: 'greed', text: "You know, my dearest brethren. And let every man be swift to hear, but slow to speak, and slow to anger." },
  { ref: "Proverbs 24:16", moment: 'loss', text: "For a just man shall fall seven times and shall rise again: but the wicked shall fall down into evil." },
  { ref: "Romans 8:28", moment: 'loss', text: "And we know that to them that love God, all things work together unto good, to such as, according to his purpose, are called to be saints." },
  { ref: "Psalm 33:19", moment: 'loss', text: "The Lord is nigh unto them that are of a contrite heart: and he will save the humble of spirit." },
  { ref: "James 1:2-4", moment: 'loss', text: "My brethren, count it all joy, when you shall fall into divers temptations; Knowing that the trying of your faith worketh patience. And patience hath a perfect work; that you may be perfect and entire, failing in nothing." },
  { ref: "Hebrews 12:11", moment: 'loss', text: "Now all chastisement for the present indeed seemeth not to bring with it joy, but sorrow: but afterwards it will yield, to them that are exercised by it, the most peaceable fruit of justice." },
  { ref: "Psalm 4:9-10", moment: 'evening', text: "In peace in the selfsame I will sleep, and I will rest: For thou, O Lord, singularly hast settled me in hope." },
  { ref: "Psalm 140:2", moment: 'evening', text: "Let my prayer be directed as incense in thy sight; the lifting up of my hands, as evening sacrifice." },
  { ref: "Luke 2:29-32", moment: 'evening', text: "Now thou dost dismiss thy servant, O Lord, according to thy word in peace; Because my eyes have seen thy salvation, Which thou hast prepared before the face of all peoples: A light to the revelation of the Gentiles, and the glory of thy people Israel." },
];
