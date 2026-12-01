/* ============================================================
   导览路线（v3.2 起）
   五条线：中轴 / 六宫 / 东路 / 西路 / 京师。
   每站只写 target 与 dwell；字幕由 tour.js 直接取 info.js 的正文，
   不再另写一套史料（ROADMAP E8）。机位由 views.spotFor() 统一计算。
   ============================================================ */
(function () {
  const GG = (window.GG = window.GG || {});

  GG.TOUR = {
    routes: [
      {
        id: 'axis',
        title: { zh: '中轴导览', en: 'The Central Axis' },
        short: { zh: '中轴', en: 'Axis' },
        stops: [
          {
            target: '午门', dwell: 9000,
          },
          {
            target: '太和门', dwell: 8000,
          },
          {
            target: '太和殿', dwell: 11000,
          },
          {
            target: '中和殿', dwell: 8000,
          },
          {
            target: '保和殿', dwell: 9000,
          },
          {
            target: '乾清门', dwell: 8000,
          },
          {
            target: '乾清宫', dwell: 10000,
          },
          {
            target: '交泰殿', dwell: 8000,
          },
          {
            target: '坤宁宫', dwell: 8000,
          },
          {
            target: '钦安殿', dwell: 9000,
          },
          {
            target: '神武门', dwell: 8000,
          },
          {
            target: '角楼', dwell: 9000,
          }
        ]
      },

      {
        id: 'inner',
        title: { zh: '六宫导览', en: 'The Six Palaces' },
        short: { zh: '六宫', en: 'Palaces' },
        stops: [
          {
            target: '乾清门', dwell: 8000,
          },
          {
            target: '景仁宫', dwell: 9000,
          },
          {
            target: '承乾宫', dwell: 9000,
          },
          {
            target: '钟粹宫', dwell: 8000,
          },
          {
            target: '延禧宫', dwell: 9000,
          },
          {
            target: '永和宫', dwell: 8000,
          },
          {
            target: '景阳宫', dwell: 8000,
          },
          {
            target: '永寿宫', dwell: 8000,
          },
          {
            target: '翊坤宫', dwell: 9000,
          },
          {
            target: '储秀宫', dwell: 10000,
          },
          {
            target: '启祥宫', dwell: 8000,
          },
          {
            target: '长春宫', dwell: 9000,
          },
          {
            target: '咸福宫', dwell: 8000,
          },
          {
            target: '万春亭', dwell: 9000,
          },
          {
            target: '延晖阁', dwell: 8000,
          },
          {
            target: '绛雪轩', dwell: 8000,
          }
        ]
      },

      /* v2.5：东路、西路、京师三条线，接住原先没有引导入口的词条。
         字幕只复述 info.js 的正文，不新增史实与尺寸。 */
      {
        id: 'east',
        title: { zh: '东路导览 · 文华与宁寿', en: 'The Eastern Route' },
        short: { zh: '东路', en: 'East' },
        stops: [
          {
            target: '文华殿', dwell: 8000,
          },
          {
            target: '文渊阁', dwell: 9000,
          },
          {
            target: '奉先殿', dwell: 8000,
          },
          {
            target: '箭亭', dwell: 8000,
          },
          {
            target: '毓庆宫', dwell: 8000,
          },
          {
            target: '南三所', dwell: 8000,
          },
          {
            target: '皇极殿', dwell: 9000,
          },
          {
            target: '宁寿宫', dwell: 8000,
          },
          {
            target: '养性殿', dwell: 8000,
          },
          {
            target: '乐寿堂', dwell: 8000,
          },
          {
            target: '畅音阁', dwell: 9000,
          },
          {
            target: '符望阁', dwell: 9000,
          }
        ]
      },

      {
        id: 'west',
        title: { zh: '西路导览 · 武英与慈宁', en: 'The Western Route' },
        short: { zh: '西路', en: 'West' },
        stops: [
          {
            target: '武英殿', dwell: 8000,
          },
          {
            target: '浴德堂', dwell: 8000,
          },
          {
            target: '南薰殿', dwell: 8000,
          },
          {
            target: '咸安宫', dwell: 8000,
          },
          {
            target: '内务府', dwell: 8000,
          },
          {
            target: '养心殿', dwell: 10000,
          },
          {
            target: '慈宁宫', dwell: 9000,
          },
          {
            target: '寿康宫', dwell: 8000,
          },
          {
            target: '寿安宫', dwell: 8000,
          },
          {
            target: '临溪亭', dwell: 8000,
          },
          {
            target: '英华殿', dwell: 9000,
          }
        ]
      },

      {
        id: 'outer',
        title: { zh: '京师导览 · 坛庙与城阙', en: 'The Capital Beyond' },
        short: { zh: '京师', en: 'Capital' },
        stops: [
          {
            target: '端门', dwell: 8000,
          },
          {
            target: '天安门', dwell: 9000,
          },
          {
            target: '太庙', dwell: 8000,
          },
          {
            target: '社稷坛', dwell: 8000,
          },
          {
            target: '景山', dwell: 9000,
          },
          {
            target: '寿皇殿', dwell: 8000,
          },
          {
            target: '北海', dwell: 8000,
          },
          {
            target: '中南海', dwell: 8000,
          },
          {
            target: '天坛', dwell: 10000,
          },
          {
            target: '祈年殿', dwell: 10000,
          },
          {
            target: '圜丘', dwell: 9000,
          },
          {
            target: '皇穹宇', dwell: 8000,
          },
          {
            target: '天坛斋宫', dwell: 8000,
          },
          {
            target: '先农坛', dwell: 9000,
          }
        ]
      }
    ]
  };
})();
