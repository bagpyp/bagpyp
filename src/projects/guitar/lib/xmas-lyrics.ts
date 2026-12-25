// Traditional singalong texts and adaptations of the editions in the guitar README.
// Each string covers one row of the chart. A line break separates the sung phrases in that row.
export interface CarolLyrics {
  verses: string[][];
  refrain?: string[];
}

const faLa = 'Fa la la la la, la la la la!';
const tree = 'O Christmas tree, O Christmas tree,';

export const XMAS_LYRICS: Partial<Record<string, CarolLyrics>> = {
  'jingle-bells': {
    verses: [
      [
        'Dashing through the snow\nIn a one-horse open sleigh,',
        'O’er the fields we go,\nLaughing all the way.',
        'Bells on bobtails ring,\nMaking spirits bright.',
        'What fun it is to ride and sing\nA sleighing song tonight! Oh!',
      ],
      [
        'A day or two ago,\nI thought I’d take a ride,',
        'And soon Miss Fanny Bright\nWas seated by my side.',
        'The horse was lean and lank,\nMisfortune seemed his lot.',
        'He got into a drifted bank,\nAnd then we got upsot! Oh!',
      ],
      [
        'A day or two ago,\nThe story I must tell,',
        'I went out on the snow,\nAnd on my back I fell.',
        'A gent was riding by\nIn a one-horse open sleigh.',
        'He laughed as there I sprawling lay,\nBut quickly drove away! Oh!',
      ],
      [
        'Now the ground is white,\nGo it while you’re young.',
        'Take the girls tonight\nAnd sing this sleighing song.',
        'Just get a bobtailed bay,\nTwo-forty as his speed.',
        'Hitch him to an open sleigh\nAnd crack! You’ll take the lead. Oh!',
      ],
    ],
    refrain: [
      'Jingle bells, jingle bells,\nJingle all the way!',
      'Oh, what fun it is to ride\nIn a one-horse open sleigh! Hey!',
      'Jingle bells, jingle bells,\nJingle all the way!',
      'Oh, what fun it is to ride\nIn a one-horse open sleigh!',
    ],
  },
  'deck-the-halls': {
    verses: [
      ['Deck the halls with boughs of holly,', '’Tis the season to be jolly,',
        'Don we now our gay apparel,', 'Troll the ancient Yuletide carol,'],
      ['See the blazing Yule before us,', 'Strike the harp and join the chorus,',
        'Follow me in merry measure,', 'While I tell of Yuletide treasure,'],
      ['Fast away the old year passes,', 'Hail the new, ye lads and lasses,',
        'Sing we joyous, all together,', 'Heedless of the wind and weather,'],
    ].map(verse => verse.map(line => line + '\n' + faLa)),
  },
  'up-on-the-housetop': {
    verses: [
      [
        'Up on the housetop reindeer pause,\nOut jumps good old Santa Claus.',
        'Down through the chimney with lots of toys,\nAll for the little ones’ Christmas joys.',
      ],
      [
        'First comes the stocking of little Nell,\nOh, dear Santa, fill it well!',
        'Give her a dolly that laughs and cries,\nOne that will open and shut her eyes.',
      ],
      [
        'Next comes the stocking of little Will,\nOh, just see what a glorious fill!',
        'Here is a hammer and lots of tacks,\nAlso a ball and a whip that cracks.',
      ],
    ],
    refrain: [
      'Ho, ho, ho! Who wouldn’t go?\nHo, ho, ho! Who wouldn’t go?',
      'Up on the housetop, click, click, click!\nDown through the chimney with good Saint Nick!',
    ],
  },
  'angels-we-have-heard': {
    verses: [
      [
        'Angels we have heard on high,\nSweetly singing o’er the plains,',
        'And the mountains in reply\nEchoing their joyous strains.',
      ],
      [
        'Shepherds, why this jubilee?\nWhy your joyous strains prolong?',
        'What the gladsome tidings be\nWhich inspire your heavenly song?',
      ],
      [
        'Come to Bethlehem and see\nHim whose birth the angels sing.',
        'Come, adore on bended knee\nChrist the Lord, the newborn King.',
      ],
      [
        'See Him in a manger laid,\nWhom the choirs of angels praise.',
        'Mary, Joseph, lend your aid,\nWhile our hearts in love we raise.',
      ],
    ],
    refrain: ['Gloria', 'in excelsis Deo!', 'Gloria', 'in excelsis Deo!'],
  },
  'silent-night': {
    verses: [
      [
        'Silent night, holy night!\nAll is calm, all is bright,',
        'Round yon virgin mother and child.\nHoly infant so tender and mild,',
        'Sleep in heavenly peace,\nSleep in heavenly peace.',
      ],
      [
        'Silent night, holy night!\nShepherds quake at the sight.',
        'Glories stream from heaven afar,\nHeavenly hosts sing Alleluia!',
        'Christ the Savior is born,\nChrist the Savior is born.',
      ],
      [
        'Silent night, holy night!\nSon of God, love’s pure light.',
        'Radiant beams from Thy holy face,\nWith the dawn of redeeming grace,',
        'Jesus, Lord, at Thy birth,\nJesus, Lord, at Thy birth.',
      ],
    ],
  },
  'away-in-a-manger': {
    verses: [
      [
        'Away in a manger, no crib for a bed,',
        'The little Lord Jesus laid down His sweet head.',
        'The stars in the sky looked down where He lay,',
        'The little Lord Jesus, asleep on the hay.',
      ],
      [
        'The cattle are lowing, the baby awakes,',
        'But little Lord Jesus, no crying He makes.',
        'I love Thee, Lord Jesus, look down from the sky',
        'And stay by my cradle till morning is nigh.',
      ],
      [
        'Be near me, Lord Jesus, I ask Thee to stay',
        'Close by me forever, and love me, I pray.',
        'Bless all the dear children in Thy tender care,',
        'And fit us for heaven to live with Thee there.',
      ],
    ],
  },
  'o-christmas-tree': {
    verses: [
      ['How lovely are thy branches!', 'Not only green when summer’s here,\nBut also when ’tis cold and drear.'],
      ['How often you delight me!', 'Each Christmas Eve your boughs so bright\nHave filled my heart with pure delight.'],
      ['Your leaves can teach a lesson.', 'Of hope and faith in winter’s cold,\nOf strength when summer days grow old.'],
    ].map(([line, middle]) => {
      const opening = tree + '\n' + line;
      return [opening, opening, middle, opening];
    }),
  },
  'hark-the-herald': {
    verses: [
      [
        'Hark! The herald angels sing,\n“Glory to the newborn King!',
        'Peace on earth and mercy mild,\nGod and sinners reconciled!”',
        'Joyful, all ye nations, rise,\nJoin the triumph of the skies.',
        'With th’angelic host proclaim,\n“Christ is born in Bethlehem!”',
      ],
      [
        'Christ, by highest heaven adored,\nChrist, the everlasting Lord!',
        'Late in time behold Him come,\nOffspring of the virgin’s womb.',
        'Veiled in flesh the Godhead see,\nHail th’incarnate Deity,',
        'Pleased as man with man to dwell,\nJesus, our Emmanuel.',
      ],
      [
        'Hail the heaven-born Prince of Peace!\nHail the Sun of Righteousness!',
        'Light and life to all He brings,\nRisen with healing in His wings.',
        'Mild He lays His glory by,\nBorn that man no more may die,',
        'Born to raise the sons of earth,\nBorn to give them second birth.',
      ],
    ],
    refrain: ['Hark! The herald angels sing,\n“Glory to the newborn King!”'],
  },
  'o-little-town': {
    verses: [
      [
        'O little town of Bethlehem,\nHow still we see thee lie!',
        'Above thy deep and dreamless sleep\nThe silent stars go by.',
        'Yet in thy dark streets shineth\nThe everlasting light.',
        'The hopes and fears of all the years\nAre met in thee tonight.',
      ],
      [
        'For Christ is born of Mary,\nAnd gathered all above,',
        'While mortals sleep, the angels keep\nTheir watch of wondering love.',
        'O morning stars, together\nProclaim the holy birth,',
        'And praises sing to God the King,\nAnd peace to men on earth.',
      ],
      [
        'How silently, how silently,\nThe wondrous gift is given!',
        'So God imparts to human hearts\nThe blessings of His heaven.',
        'No ear may hear His coming,\nBut in this world of sin,',
        'Where meek souls will receive Him still,\nThe dear Christ enters in.',
      ],
      [
        'O holy Child of Bethlehem,\nDescend to us, we pray.',
        'Cast out our sin and enter in,\nBe born in us today.',
        'We hear the Christmas angels\nThe great glad tidings tell.',
        'O come to us, abide with us,\nOur Lord Emmanuel!',
      ],
    ],
  },
  'joy-to-the-world': {
    verses: [
      [
        'Joy to the world! The Lord is come,',
        'Let earth receive her King.',
        'Let every heart prepare Him room,',
        'And heaven and nature sing,\nAnd heaven and nature sing,',
        'And heaven, and heaven and nature sing.',
      ],
      [
        'Joy to the world! The Savior reigns,',
        'Let men their songs employ,',
        'While fields and floods, rocks, hills and plains',
        'Repeat the sounding joy,\nRepeat the sounding joy,',
        'Repeat, repeat the sounding joy.',
      ],
      [
        'No more let sins and sorrows grow,',
        'Nor thorns infest the ground.',
        'He comes to make His blessings flow',
        'Far as the curse is found,\nFar as the curse is found,',
        'Far as, far as the curse is found.',
      ],
      [
        'He rules the world with truth and grace',
        'And makes the nations prove',
        'The glories of His righteousness',
        'And wonders of His love,\nAnd wonders of His love,',
        'And wonders, wonders of His love.',
      ],
    ],
  },
  'the-first-noel': {
    verses: [
      [
        'The first Noel the angel did say',
        'Was to certain poor shepherds in fields as they lay.',
        'In fields where they lay keeping their sheep,',
        'On a cold winter’s night that was so deep.',
      ],
      [
        'They looked up and saw a star',
        'Shining in the east beyond them far.',
        'And to the earth it gave great light,',
        'And so it continued both day and night.',
      ],
      [
        'And by the light of that same star',
        'Three wise men came from country far.',
        'To seek for a king was their intent,',
        'And to follow the star wherever it went.',
      ],
      [
        'This star drew nigh to the northwest,',
        'O’er Bethlehem it took its rest.',
        'And there it did both stop and stay,',
        'Right over the place where Jesus lay.',
      ],
      [
        'Then entered in those wise men three,',
        'Full reverently upon their knee,',
        'And offered there in His presence',
        'Their gold and myrrh and frankincense.',
      ],
      [
        'Then let us all with one accord',
        'Sing praises to our heavenly Lord,',
        'That hath made heaven and earth of naught,',
        'And with His blood mankind hath bought.',
      ],
    ],
    refrain: ['Noel, Noel, Noel, Noel!', 'Born is the King of Israel!'],
  },
  'o-come-all-ye-faithful': {
    verses: [
      [
        'O come, all ye faithful,\nJoyful and triumphant,',
        'O come ye, O come ye to Bethlehem.',
        'Come and behold Him,\nBorn the King of angels.',
      ],
      [
        'God of God,\nLight of Light,',
        'Lo, He abhors not the virgin’s womb.',
        'Very God,\nBegotten, not created.',
      ],
      [
        'Sing, choirs of angels,\nSing in exultation,',
        'Sing, all ye citizens of heaven above!',
        'Glory to God,\nAll glory in the highest!',
      ],
      [
        'Yea, Lord, we greet Thee,\nBorn this happy morning,',
        'Jesus, to Thee be all glory given.',
        'Word of the Father,\nNow in flesh appearing.',
      ],
    ],
    refrain: [
      'O come, let us adore Him,\nO come, let us adore Him,',
      'O come, let us adore Him,\nChrist the Lord!',
    ],
  },
  'good-king-wenceslas': {
    verses: [
      [
        'Good King Wenceslas looked out\nOn the feast of Stephen,',
        'When the snow lay round about,\nDeep and crisp and even.',
        'Brightly shone the moon that night,\nThough the frost was cruel,',
        'When a poor man came in sight,\nGathering winter fuel.',
      ],
      [
        '“Hither, page, and stand by me,\nIf thou know’st it, telling,',
        'Yonder peasant, who is he?\nWhere and what his dwelling?”',
        '“Sire, he lives a good league hence,\nUnderneath the mountain,',
        'Right against the forest fence,\nBy Saint Agnes’ fountain.”',
      ],
      [
        '“Bring me flesh and bring me wine,\nBring me pine logs hither.',
        'Thou and I will see him dine,\nWhen we bear them thither.”',
        'Page and monarch, forth they went,\nForth they went together,',
        'Through the rude wind’s wild lament\nAnd the bitter weather.',
      ],
      [
        '“Sire, the night is darker now,\nAnd the wind blows stronger.',
        'Fails my heart, I know not how,\nI can go no longer.”',
        '“Mark my footsteps, good my page,\nTread thou in them boldly.',
        'Thou shalt find the winter’s rage\nFreeze thy blood less coldly.”',
      ],
      [
        'In his master’s steps he trod,\nWhere the snow lay dinted.',
        'Heat was in the very sod\nWhich the saint had printed.',
        'Therefore, Christian men, be sure,\nWealth or rank possessing,',
        'Ye who now will bless the poor\nShall yourselves find blessing.',
      ],
    ].map(verse => [...verse, '']), // The final bar sustains the last syllable.
  },
  'jolly-old-saint-nicholas': {
    verses: [
      [
        'Jolly old Saint Nicholas,\nLean your ear this way.',
        'Don’t you tell a single soul\nWhat I’m going to say.',
        'Christmas Eve is coming soon,\nNow, you dear old man,',
        'Whisper what you’ll bring to me,\nTell me if you can.',
      ],
      [
        'When the clock is striking twelve,\nWhen I’m fast asleep,',
        'Down the chimney broad and black,\nWith your pack you’ll creep.',
        'All the stockings you will find\nHanging in a row.',
        'Mine will be the shortest one,\nYou’ll be sure to know.',
      ],
      [
        'Johnny wants a pair of skates,\nSusy wants a sled,',
        'Nellie wants a storybook,\nOne she hasn’t read.',
        'As for me, my little brain\nIsn’t very bright.',
        'Choose for me, old Santa Claus,\nWhat you think is right.',
      ],
    ],
  },
  'what-child-is-this': {
    verses: [
      [
        'What child is this, who, laid to rest,\nOn Mary’s lap is sleeping?',
        'Whom angels greet with anthems sweet,\nWhile shepherds watch are keeping?',
      ],
      [
        'Why lies He in such mean estate,\nWhere ox and ass are feeding?',
        'Good Christian, fear, for sinners here\nThe silent Word is pleading.',
      ],
      [
        'So bring Him incense, gold and myrrh,\nCome, peasant, king, to own Him.',
        'The King of kings salvation brings,\nLet loving hearts enthrone Him.',
      ],
    ],
    refrain: [
      'This, this is Christ the King,\nWhom shepherds guard and angels sing.',
      'Haste, haste to bring Him laud,\nThe babe, the son of Mary.',
    ],
  },
  'god-rest-ye': {
    verses: [
      [
        'God rest ye merry, gentlemen,\nLet nothing you dismay.',
        'Remember Christ our Savior\nWas born on Christmas Day,',
        'To save us all from Satan’s power\nWhen we were gone astray.',
      ],
      [
        'In Bethlehem, in Israel,\nThis blessed Babe was born,',
        'And laid within a manger\nUpon this blessed morn.',
        'The which His mother Mary\nDid nothing take in scorn.',
      ],
      [
        'From God our heavenly Father\nA blessed angel came,',
        'And unto certain shepherds\nBrought tidings of the same,',
        'How that in Bethlehem was born\nThe Son of God by name.',
      ],
      [
        '“Fear not then,” said the angel,\n“Let nothing you affright.',
        'This day is born a Savior\nOf a pure virgin bright,',
        'To free all those who trust in Him\nFrom Satan’s power and might.”',
      ],
      [
        'The shepherds at those tidings\nRejoiced much in mind,',
        'And left their flocks a-feeding\nIn tempest, storm and wind,',
        'And went to Bethlehem straightway\nThis blessed Babe to find.',
      ],
      [
        'And when they came to Bethlehem,\nWhere our dear Savior lay,',
        'They found Him in a manger,\nWhere oxen feed on hay.',
        'His mother Mary kneeling down\nUnto the Lord did pray.',
      ],
      [
        'Now to the Lord sing praises,\nAll you within this place,',
        'And with true love and brotherhood\nEach other now embrace.',
        'This holy tide of Christmas\nAll others doth deface.',
      ],
    ],
    refrain: [
      'O tidings of comfort and joy,\nComfort and joy!',
      'O tidings of comfort and joy!',
    ],
  },
  'we-three-kings': {
    verses: [
      [
        'We three kings of Orient are,\nBearing gifts we traverse afar,',
        'Field and fountain, moor and mountain,\nFollowing yonder star. O…',
      ],
      [
        'Born a King on Bethlehem’s plain,\nGold I bring to crown Him again,',
        'King forever, ceasing never,\nOver us all to reign. O…',
      ],
      [
        'Frankincense to offer have I,\nIncense owns a Deity nigh.',
        'Prayer and praising, all men raising,\nWorship Him, God on high. O…',
      ],
      [
        'Myrrh is mine, its bitter perfume\nBreathes a life of gathering gloom.',
        'Sorrowing, sighing, bleeding, dying,\nSealed in the stone-cold tomb. O…',
      ],
      [
        'Glorious now behold Him arise,\nKing and God and Sacrifice.',
        'Alleluia, alleluia!\nEarth to heaven replies. O…',
      ],
    ],
    refrain: [
      'Star of wonder, star of night,\nStar with royal beauty bright,',
      'Westward leading, still proceeding,\nGuide us to Thy perfect light.',
    ],
  },
};
