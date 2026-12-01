/* ============================================================
   明清格局对比（纯数据，只做说明，不改几何）
   每条差异都带年代标注与依据说明；依据只写「本场景词条 + 通行沿革」，
   不标未经核对的卷次，避免伪造史料。界面必须显示 disclaimer。
   ============================================================ */
(function () {
  const GG = (window.GG = window.GG || {});

  GG.ERAS = {
    initial: 'qing',
    disclaimer: {
      zh: '示意对比，非史实复原动画。切换只改变说明文字，场景几何不变。',
      en: 'An indicative comparison, not a historical reconstruction animation. Switching eras changes the notes only; the geometry stays the same.'
    },
    intro: {
      zh: '同一座宫城，明清两代的用法与称谓并不一样。选一个朝代，看几处有据可查的变化。',
      en: 'The same palace was used and named differently under the Ming and Qing. Pick a dynasty to read a few documented changes.'
    },
    eras: [
      {
        id: 'ming', label: { zh: '明代', en: 'Ming' }, span: '1420–1644',
        summary: {
          zh: '永乐十八年建成，奉天、华盖、谨身三殿与「御门听政」是这一期的关键词。',
          en: 'Completed in 1420; the Fengtian–Huagai–Jinshen halls and audiences at the gate define this period.'
        }
      },
      {
        id: 'qing', label: { zh: '清代', en: 'Qing' }, span: '1644–1912',
        summary: {
          zh: '沿用明宫而重定称谓、改建内廷，并增建乾隆朝的东路与藏书、礼制建筑。',
          en: 'The Ming plan was kept but renamed and refurbished, with Qianlong-era additions on the east route.'
        }
      }
    ],
    changes: [
      {
        key: 'taihemen',
        era: { zh: '明永乐十八年（1420）建／清顺治二年（1645）改称', en: 'Built 1420 / renamed 1645' },
        ming: {
          zh: '称奉天门，是「御门听政」的场所，皇帝在此处理早朝奏事。',
          en: 'Named Fengtianmen, the gate where the emperor held morning audiences.'
        },
        qing: {
          zh: '改称太和门，仍是外朝三大殿院落的正门，听政重心移至乾清门与养心殿。',
          en: 'Renamed Taihemen; audiences moved to Qianqingmen and Yangxindian.'
        },
        source: {
          zh: '依据：本场景「太和门」词条所载「初名奉天门」与明清宫门改名的通行记载。',
          en: 'Basis: the site’s Taihemen entry (“originally Fengtianmen”) and commonly recorded Ming–Qing gate renamings.'
        }
      },
      {
        key: 'baohedian',
        era: { zh: '明永乐十八年（1420）建／清乾隆朝起为殿试场所', en: 'Built 1420 / palace examinations from the Qianlong reign' },
        ming: {
          zh: '称谨身殿，册立皇后、皇太子时在此更衣。',
          en: 'Named Jinshendian; used as a robing hall for investitures.'
        },
        qing: {
          zh: '改称保和殿，殿试自乾隆朝固定于此，「天子门生」由此而来。',
          en: 'Renamed Baohedian; the palace examination was held here from the Qianlong reign.'
        },
        source: {
          zh: '依据：本场景「保和殿」词条所载明代更衣、清代殿试两种用法。',
          en: 'Basis: the site’s Baohedian entry describing both usages.'
        }
      },
      {
        key: 'kunninggong',
        era: { zh: '明永乐十八年（1420）建／清顺治年间改建', en: 'Built 1420 / remodelled in the Shunzhi reign' },
        ming: {
          zh: '皇后的正宫，是内廷中轴上的寝殿。',
          en: 'The empress’s principal residence on the inner axis.'
        },
        qing: {
          zh: '改建后东暖阁作皇帝大婚洞房，西侧设萨满祭祀神堂，保留满族旧俗。',
          en: 'Rebuilt with a bridal chamber in the east and a shamanic shrine in the west.'
        },
        source: {
          zh: '依据：本场景「坤宁宫」词条所载清代改建与祭祀用途。',
          en: 'Basis: the site’s Kunninggong entry on the Qing remodelling and ritual use.'
        }
      },
      {
        key: 'shenwumen',
        era: { zh: '明永乐十八年（1420）建／清康熙年间避讳改称', en: 'Built 1420 / renamed in the Kangxi reign' },
        ming: {
          zh: '称玄武门，取北方玄武之意。',
          en: 'Named Xuanwumen after the northern deity Xuanwu.'
        },
        qing: {
          zh: '避康熙帝玄烨名讳，改称神武门，今为博物院主要参观出口。',
          en: 'Renamed Shenwumen to avoid the Kangxi emperor’s personal name taboo.'
        },
        source: {
          zh: '依据：本场景「神武门」词条所载避讳改名的通行说法。',
          en: 'Basis: the site’s Shenwumen entry on the naming taboo.'
        }
      },
      {
        key: 'daqingmen',
        era: { zh: '明永乐年间建／清顺治元年（1644）改称', en: 'Built in the Yongle reign / renamed 1644' },
        ming: {
          zh: '称大明门，是皇城最南端的门，门内千步廊直达承天门。',
          en: 'Named Damingmen, the southernmost gate of the Imperial City.'
        },
        qing: {
          zh: '改称大清门，民国初年再改中华门；门内御路格局未变。',
          en: 'Renamed Daqingmen, then Zhonghuamen in the Republic; the processional axis remained.'
        },
        source: {
          zh: '依据：本场景「大清门」词条所载三次更名与千步廊位置。',
          en: 'Basis: the site’s Daqingmen entry on the three successive names.'
        }
      },
      {
        key: 'qiniandian',
        era: { zh: '明永乐十八年（1420）建大祀殿／清乾隆十九年（1754）定型／清光绪二十二年（1896）重建', en: '1420 Dasi Hall / final form 1754 / rebuilt 1896' },
        ming: {
          zh: '初为合祭天地的「大祀殿」，矩形大殿，与今日圆殿形制不同。',
          en: 'Originally the rectangular Dasi Hall for combined sacrifices to Heaven and Earth.'
        },
        qing: {
          zh: '嘉靖分祀后改建为三重檐圆形祈年殿，乾隆朝定型；现存为光绪重建，形制同乾隆。',
          en: 'Rebuilt as the triple-eaved circular hall, fixed in the Qianlong reign; the surviving hall dates to 1896.'
        },
        source: {
          zh: '依据：本场景「祈年殿」词条与 docs/tiantan.md 的乾隆十九年格局说明。',
          en: 'Basis: the site’s Qiniandian entry and docs/tiantan.md on the 1754 layout.'
        }
      },
      {
        key: 'jingshan',
        era: { zh: '明永乐年间堆土成山／清顺治十二年（1655）改称', en: 'Mounded in the Yongle reign / renamed 1655' },
        ming: {
          zh: '称万岁山，俗称煤山，为营建宫城与护城河时堆土而成。',
          en: 'Named Wansuishan (“Longevity Hill”), formed from excavated soil.'
        },
        qing: {
          zh: '改称景山，五峰与万春亭成为全城制高点；崇祯自缢处在其东麓。',
          en: 'Renamed Jingshan; its five peaks became the city’s highest viewpoint.'
        },
        source: {
          zh: '依据：本场景「景山」词条所载名称沿革与五峰格局。',
          en: 'Basis: the site’s Jingshan entry on the renaming and five peaks.'
        }
      },
      {
        key: 'junjichu',
        era: { zh: '清雍正七年（1729）设，明代无此机构', en: 'Founded 1729; no Ming equivalent' },
        ming: {
          zh: '明代无军机处，相应的机务由内阁与司礼监分掌，此处只是乾清门外的值房地带。',
          en: 'No such office existed; the Grand Secretariat and the Directorate of Ceremonial handled paperwork.'
        },
        qing: {
          zh: '雍正设军机处，值房紧邻养心殿，成为中枢机务所在，是清代新增的功能空间。',
          en: 'The Grand Council was established next to Yangxindian as the Qing command centre.'
        },
        source: {
          zh: '依据：本场景「军机处」词条所载雍正七年设立；明代部分为制度背景说明，场景未做增删。',
          en: 'Basis: the site’s Junjichu entry (founded 1729); the Ming note is institutional background only.'
        }
      },
      {
        key: 'yangxindian',
        era: { zh: '明嘉靖年间建／清雍正起为寝宫与理政中心', en: 'Built in the Jiajing reign / residence and seat of government from 1723' },
        ming: {
          zh: '乾清宫西侧的附属院落，皇帝日常起居仍以中轴上的乾清宫为主。',
          en: 'A side compound west of Qianqinggong; the emperor’s daily life centred on the axis.'
        },
        qing: {
          zh: '雍正帝由乾清宫移居于此，此后八位皇帝沿袭，寝宫与理政中心随之西移。',
          en: 'From Yongzheng the emperors lived here; the court’s working centre shifted west with them.'
        },
        source: {
          zh: '依据：本场景「养心殿」词条所载雍正移居与八位皇帝沿袭。',
          en: 'Basis: the site’s Yangxindian entry on the Yongzheng move and eight succeeding emperors.'
        }
      },
      {
        key: 'taihedian',
        era: { zh: '明永乐十八年（1420）建奉天殿／清顺治二年（1645）改称太和殿', en: 'Built 1420 as Fengtian Hall / renamed 1645' },
        ming: {
          zh: '称奉天殿，取「奉天承运」之意，是明代大朝会与登极典礼的正殿。',
          en: 'Named Fengtiandian (“Receiving Heaven’s Mandate”), the Ming throne hall.'
        },
        qing: {
          zh: '改称太和殿；现存殿身为康熙三十四年（1695）重建，形制沿用至今。',
          en: 'Renamed Taihedian; the present hall was rebuilt in 1695 and keeps its Qing form.'
        },
        source: {
          zh: '依据：本场景「太和殿」词条的康熙重建年代与明清殿名沿革的通行记载。',
          en: 'Basis: the site’s Taihedian entry (1695 rebuilding) and commonly recorded Ming–Qing renaming.'
        }
      },
      {
        key: 'zhonghedian',
        era: { zh: '明永乐十八年（1420）建华盖殿／明嘉靖与清顺治两次改名', en: 'Built 1420 as Huagai Hall / renamed twice' },
        ming: {
          zh: '初名华盖殿，嘉靖年间改称中极殿，为三大殿中的方殿。',
          en: 'First Huagaidian, renamed Zhongjidian in the Jiajing reign.'
        },
        qing: {
          zh: '改称中和殿，皇帝赴太和殿大典前在此小憩、接受执事官员行礼。',
          en: 'Renamed Zhonghedian; the emperor rested here before great ceremonies.'
        },
        source: {
          zh: '依据：殿名沿革按通行记载；用途见本场景「中和殿」词条。',
          en: 'Basis: commonly recorded renamings; usage from the site’s Zhonghedian entry.'
        }
      },
      {
        key: 'jiaotaidian',
        era: { zh: '明嘉靖年间建／清乾隆朝钦定二十五宝', en: 'Built in the Jiajing reign / twenty-five seals codified under Qianlong' },
        ming: {
          zh: '内廷中轴上的小殿，与后妃居所相连，专门用途的记载较少。',
          en: 'A small hall on the inner axis; its dedicated use is sparsely recorded.'
        },
        qing: {
          zh: '成为存放二十五方皇帝御宝之所，皇后亦在此接受朝贺，象征皇权法统。',
          en: 'Housed the twenty-five imperial seals; empresses received congratulations here.'
        },
        source: {
          zh: '依据：本场景「交泰殿」词条所载二十五宝与朝贺；明代表述从简。',
          en: 'Basis: the site’s Jiaotaidian entry on the seals and congratulations.'
        }
      },
      {
        key: 'ningshougong',
        era: { zh: '明永乐十八年（1420）建仁寿宫／清康熙二十八年（1689）改建宁寿宫／清乾隆三十七年（1772）扩为太上皇宫殿区', en: '1420 Renshou Palace / 1689 Ningshou Palace / 1772 retired-emperor precinct' },
        ming: {
          zh: '明代为仁寿宫等太后、太妃居所，属东路北端的宫院群。',
          en: 'Ming dowager residences such as Renshougong at the north of the east route.'
        },
        qing: {
          zh: '康熙改建为宁寿宫；乾隆三十七年扩为太上皇宫殿区，皇极殿、养性殿、乐寿堂与花园次第而成。',
          en: 'Rebuilt under Kangxi and expanded in 1772 into the retired emperor’s precinct.'
        },
        source: {
          zh: '依据：本场景「宁寿宫」「皇极殿」词条的清代沿革；明代仁寿宫为通行沿革。',
          en: 'Basis: the site’s Ningshougong and Huangjidian entries; the Ming Renshougong is commonly recorded.'
        }
      },
      {
        key: 'tiantan',
        era: { zh: '明永乐十八年（1420）建天地坛／明嘉靖九年（1530）分祀／清乾隆十九年（1754）定型', en: '1420 Altar of Heaven and Earth / 1530 separate sacrifices / final form 1754' },
        ming: {
          zh: '初为合祀天地的天地坛；嘉靖九年分祀天地，另建圜丘，形成南郊祭天祈谷两组祭坛。',
          en: 'Originally a combined altar; in 1530 Heaven and Earth were worshipped separately.'
        },
        qing: {
          zh: '乾隆十四至十九年（1749—1754）大修：圜丘改艾叶青石，祈年殿三色瓦统一为蓝琉璃，坛域格局定型。',
          en: 'The 1749–1754 overhaul fixed the present layout and blue-glazed roofs.'
        },
        source: {
          zh: '依据：本场景「天坛」「祈年殿」「圜丘」词条与 docs/tiantan.md 的乾隆十九年格局说明。',
          en: 'Basis: the site’s Tiantan, Qiniandian and Huanqiu entries and docs/tiantan.md.'
        }
      },
      {
        key: 'dianmen',
        era: { zh: '明永乐十八年（1420）建／清顺治年间改称', en: 'Built 1420 / renamed in the Shunzhi reign' },
        ming: {
          zh: '称北安门，是皇城北面的正门。',
          en: 'Named Bei’anmen, the northern gate of the Imperial City.'
        },
        qing: {
          zh: '改称地安门，俗称后门；帝后赴地坛祭祀、皇帝北巡多由此出。',
          en: 'Renamed Di’anmen (“Back Gate”), used for sacrifices at the Altar of Earth.'
        },
        source: {
          zh: '依据：本场景「地安门」词条与皇城北门改名的通行记载。',
          en: 'Basis: the site’s Di’anmen entry and commonly recorded renaming.'
        }
      }
    ]
  };
})();
