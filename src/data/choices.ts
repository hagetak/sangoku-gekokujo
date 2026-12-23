/**
 * 割り込み2択（謀反予兆・超大物・玉璽・時代の分岐・伏線回収）と最終決戦。
 * build で成功率まで計算して表示し、resolve は表示した成功率どおりに判定する。
 */
import type { ChoiceInstance, ChoiceKind, ChoiceOption, ChoiceResult, EraId, GameState, KarmaId } from '../types';
import { battleRate, betrayerOf, coupRate, rivalOf } from '../utils/final';
import type { Rng } from '../utils/rng';
import {
  addAmbition,
  addVirtue,
  clampRate,
  gname,
  has,
  log,
  mulTroops,
  plant,
  promote,
  rankName,
  recruit,
  removeRetainer,
  roll,
  setFlag,
  clearFlag,
  weakest,
  MAX_RETAINERS,
} from '../utils/state';
import { GENERAL_BY_ID } from './generals';
import { EMPEROR } from './world';

export interface ChoiceDef {
  id: string;
  kind: ChoiceKind;
  build: (s: GameState, gid?: string) => ChoiceInstance;
  resolve: (d: GameState, key: string, rng: Rng, inst: ChoiceInstance) => ChoiceResult;
}

const opt = (key: string, label: string, sub: string, tone: ChoiceOption['tone'], rate?: number): ChoiceOption => ({ key, label, sub, tone, rate });
const rateOf = (inst: ChoiceInstance, key: string) => inst.options.find((o) => o.key === key)?.rate;

/** 判定つきの選択肢を解決する */
function gamble(rng: Rng, rate: number, win: () => Omit<ChoiceResult, 'ok' | 'rolled'>, lose: () => Omit<ChoiceResult, 'ok' | 'rolled'>): ChoiceResult {
  const r = roll(rng, rate);
  const body = r.ok ? win() : lose();
  return { ...body, ok: r.ok, rolled: true, rate, roll: r.roll };
}
const sure = (body: Omit<ChoiceResult, 'ok' | 'rolled'>): ChoiceResult => ({ ...body, ok: true, rolled: false });

/** いっぱいのとき「※〇〇と交代」 */
const swapNote = (s: GameState) => (s.retainers.length >= MAX_RETAINERS ? `（※${gname(weakest(s)!.id)}と交代）` : '');

const LEGEND_TEXT: Record<string, { title: string; text: string }> = {
  lvbu: { title: '飛将・呂布', text: '赤兎馬に跨る鬼神が、新たな主を値踏みしている' },
  guanyu: { title: '美髯公・関羽', text: '青龍刀を携えた義の豪傑が、陣の前に立った' },
  zhugeliang: { title: '臥龍・諸葛亮', text: '草廬に眠る天才軍師の噂を聞いた' },
  zhouyu: { title: '美周郎・周瑜', text: '江東の名将が、乱世の主を見定めに来た' },
};

export const CHOICES: Record<string, ChoiceDef> = {
  // ① 謀反予兆
  rebel: {
    id: 'rebel',
    kind: 'rebel',
    build: (s, gid = '') => {
      const g = GENERAL_BY_ID[gid];
      const r = s.retainers.find((x) => x.id === gid);
      const rate = clampRate(28 + s.virtue * 0.45 + (s.mode === 'holy' ? 20 : 0) - (g.temper === '危険' ? 10 : 0));
      return {
        id: 'rebel',
        kind: 'rebel',
        title: '謀反予兆',
        text: `${g.name}の目に不穏な光が宿る…（忠誠 ${r?.loyalty ?? 0}）`,
        gid,
        options: [
          opt('gamble', '放置して賭ける', '鎮圧できれば兵力×2.0・倍率維持／失敗で離反', 'neutral', rate),
          opt('purge', '先に粛清する', '確実に兵力吸収（×1.2）・野望+20', 'ambition'),
        ],
      };
    },
    resolve: (d, key, rng, inst) => {
      const gid = inst.gid!;
      const name = gname(gid);
      if (key === 'gamble')
        return gamble(
          rng,
          rateOf(inst, key)!,
          () => {
            const r = d.retainers.find((x) => x.id === gid);
            if (r) r.loyalty = 85;
            mulTroops(d, 2.0);
            log(d, `${name}の謀反を鎮圧。降兵を吸収し兵力倍増`, 8, 'rebel');
            return { headline: '鎮圧成功！', text: `${name}はひれ伏した。兵力×2.0、忠誠85に回復` };
          },
          () => {
            removeRetainer(d, gid);
            mulTroops(d, 0.6);
            d.betrayals++;
            plant(d, 'traitor_rival', 99, `${name}が離反`, gid);
            log(d, `${name}が謀反！兵の四割を奪って去った`, 9, 'rebel');
            return { headline: '謀反！', text: `${name}が兵を率いて離反した。兵力-40%。いずれ宿敵として現れる…`, lost: gid };
          },
        );
      removeRetainer(d, gid);
      mulTroops(d, 1.2);
      addAmbition(d, 20);
      plant(d, 'purge_orphan', 2, `${name}を粛清`, gid);
      log(d, `${name}を粛清。その兵を吸収した`, 6, 'rebel');
      return sure({ headline: '粛清', text: `${name}を斬った。兵力×1.2・野望+20`, lost: gid });
    },
  },

  // ② 超大物との遭遇
  legend: {
    id: 'legend',
    kind: 'legend',
    build: (s, gid = '') => {
      const t = LEGEND_TEXT[gid] ?? { title: gname(gid), text: '名だたる英傑が現れた' };
      const force = clampRate(28 + s.ambition * 0.35 + s.rank * 5 + (s.mode === 'demon' ? 15 : 0) + (s.origin === 'warrior' ? 15 : 0));
      const persuade = clampRate(22 + s.virtue * 0.45 + s.rank * 6 + (s.mode === 'holy' ? 20 : 0) + (s.origin === 'warrior' ? 10 : 0));
      const note = swapNote(s);
      return {
        id: 'legend',
        kind: 'legend',
        title: t.title,
        text: t.text,
        gid,
        options: [
          opt('force', '強引に奪い取る', `野望+20／成功で登用（忠誠低め）・失敗で兵力-25%${note}`, 'ambition', force),
          opt('persuade', '礼を尽くして説得', `人望+20／成功で登用（忠誠が高い）${note}`, 'virtue', persuade),
        ],
      };
    },
    resolve: (d, key, rng, inst) => {
      const gid = inst.gid!;
      const name = gname(gid);
      if (key === 'force') {
        addAmbition(d, 20);
        return gamble(
          rng,
          rateOf(inst, key)!,
          () => {
            const { replaced } = recruit(d, gid, 45);
            log(d, `超大物・${name}を力ずくで配下に`, 9, 'recruit');
            return { headline: `${name}、降る`, text: `${name}が配下に加わった（忠誠45）${replaced ? `。${gname(replaced)}は去った` : ''}`, recruited: gid };
          },
          () => {
            mulTroops(d, 0.75);
            plant(d, 'spared_rival', 3, `${name}を取り逃がす`, gid);
            log(d, `${name}の奪取に失敗。宿敵となる`, 6, 'choice');
            return { headline: '奪取失敗', text: `${name}は兵を斬り伏せて去った。兵力-25%。いずれ宿敵として戻ってくる…` };
          },
        );
      }
      addVirtue(d, 20);
      return gamble(
        rng,
        rateOf(inst, key)!,
        () => {
          const { replaced } = recruit(d, gid, 95);
          log(d, `礼を尽くし、${name}を迎える`, 9, 'recruit');
          return { headline: `${name}、仕える`, text: `${name}が忠誠95で加わった${replaced ? `。${gname(replaced)}は去った` : ''}`, recruited: gid };
        },
        () => {
          plant(d, 'legend_return', 2, `${name}に断られる`, gid);
          log(d, `${name}に断られたが、名声は高まった`, 4, 'choice');
          return { headline: '今は時にあらず', text: `${name}は静かに去った。人望+20。また会う日が来るかもしれない…` };
        },
      );
    },
  },

  // 玉璽
  jade: {
    id: 'jade',
    kind: 'jade',
    build: () => ({
      id: 'jade',
      kind: 'jade',
      title: '伝国の玉璽',
      text: '五爪の龍が刻まれた玉璽が、いま手の中にある',
      symbol: 'jade',
      options: [
        opt('seize', '玉璽を掲げる', '即昇進・野望+25・禅譲+20%／諸侯に狙われる', 'ambition'),
        opt('gift', '帝へ献上する', '人望+25・兵力×1.3・禅譲+10%', 'virtue'),
      ],
    }),
    resolve: (d, key) => {
      if (key === 'seize') {
        const p = promote(d);
        addAmbition(d, 25);
        setFlag(d, 'jade_held');
        plant(d, 'jade_held', 2, '玉璽を掲げた');
        log(d, `玉璽を掲げ${p !== undefined ? `、${rankName(p)}を名乗る` : 'た'}`, 9, 'jackpot');
        return sure({ headline: '天命、我にあり', text: `${p !== undefined ? `${rankName(p)}に昇進！` : ''}野望+25。禅譲の成功率+20%`, promotedTo: p });
      }
      addVirtue(d, 25);
      mulTroops(d, 1.3);
      setFlag(d, 'jade_gift');
      log(d, '玉璽を帝に献上し、天下の信を得た', 8, 'jackpot');
      return sure({ headline: '忠義の献上', text: '人望+25・兵力×1.3。禅譲の成功率+10%' });
    },
  },

  // ── 時代の分岐（節目の2択） ──
  era_coalition: {
    id: 'era_coalition',
    kind: 'era',
    build: () => ({
      id: 'era_coalition',
      kind: 'era',
      title: '反董卓連合',
      text: '諸侯が董卓討伐の檄を飛ばした。どちらにつく？',
      gid: 'dongzhuo',
      options: [opt('join', '連合に加わる', '人望+15・兵力-10%／盟友ができる', 'virtue'), opt('dong', '董卓に取り入る', '野望+20・兵力×1.4／危うい密謀へ', 'ambition')],
    }),
    resolve: (d, key) => {
      if (key === 'join') {
        addVirtue(d, 15);
        mulTroops(d, 0.9);
        plant(d, 'coalition_friend', 2, '反董卓連合に参加');
        log(d, '反董卓連合に加わり、盟友を得た', 5, 'choice');
        return sure({ headline: '義兵として', text: '人望+15・兵力-10%。連合の盟友ができた' });
      }
      addAmbition(d, 20);
      mulTroops(d, 1.4);
      plant(d, 'dongzhuo_plot', 2, '董卓に取り入った');
      log(d, '董卓に取り入り、兵を得た', 5, 'choice');
      return sure({ headline: '暴君の懐へ', text: '野望+20・兵力×1.4' });
    },
  },
  era_guandu: {
    id: 'era_guandu',
    kind: 'era',
    build: (s) => {
      const yuan = clampRate(38 + s.ambition * 0.25);
      const cao = clampRate(48 + s.virtue * 0.2 + s.rank * 3);
      return {
        id: 'era_guandu',
        kind: 'era',
        title: '官渡の決戦',
        text: '十万の袁紹か、寡兵の曹操か。河北の覇者を選べ',
        gid: 'yuanshao',
        options: [
          opt('yuan', '大軍の袁紹につく', '勝てば兵力×1.8／敗れれば兵力-35%', 'ambition', yuan),
          opt('cao', '寡兵の曹操につく', '勝てば昇進＋兵力×1.3／敗れれば兵力-20%', 'virtue', cao),
        ],
      };
    },
    resolve: (d, key, rng, inst) => {
      if (key === 'yuan')
        return gamble(
          rng,
          rateOf(inst, key)!,
          () => {
            mulTroops(d, 1.8);
            log(d, '官渡で袁紹軍が大勝。河北の兵を得る', 7, 'choice');
            return { headline: '河北制覇', text: '歴史が覆った！兵力×1.8' };
          },
          () => {
            mulTroops(d, 0.65);
            log(d, '官渡で袁紹とともに敗れる', 5, 'choice');
            return { headline: '烏巣、燃ゆ', text: '兵糧庫を焼かれ大敗。兵力-35%' };
          },
        );
      return gamble(
        rng,
        rateOf(inst, key)!,
        () => {
          const p = promote(d);
          mulTroops(d, 1.3);
          log(d, '官渡で曹操とともに勝利し、功を立てる', 7, 'choice');
          return { headline: '寡兵、大軍を破る', text: `${p !== undefined ? `${rankName(p)}に昇進！` : ''}兵力×1.3`, promotedTo: p };
        },
        () => {
          mulTroops(d, 0.8);
          log(d, '官渡で曹操軍が崩れる', 4, 'choice');
          return { headline: '多勢に無勢', text: '兵力-20%' };
        },
      );
    },
  },
  era_chibi: {
    id: 'era_chibi',
    kind: 'era',
    build: (s) => {
      const boat = s.karma.some((k) => k.id === 'fire_boatman' && !k.paid);
      const strat = s.retainers.filter((r) => ['zhugeliang', 'zhouyu', 'pangtong', 'luxun'].includes(r.id)).length;
      const rate = clampRate(45 + (boat ? 25 : 0) + strat * 12);
      return {
        id: 'era_chibi',
        kind: 'era',
        title: '赤壁の大火',
        text: boat ? 'あの日赦した黄巾兵が、長江一の船頭として火船を操ると言う' : '長江を埋める百万の船団。火計に賭けるか？',
        symbol: 'fire',
        options: [opt('fire', '火計に賭ける', '成功で兵力×2.0／失敗で兵力-30%', 'ambition', rate), opt('yield', '降伏を装い力を蓄える', '確実に兵力×1.2・野望+15', 'neutral')],
      };
    },
    resolve: (d, key, rng, inst) => {
      if (key === 'fire') {
        const boat = d.karma.find((k) => k.id === 'fire_boatman' && !k.paid);
        if (boat) boat.paid = true;
        return gamble(
          rng,
          rateOf(inst, key)!,
          () => {
            mulTroops(d, 2.0);
            log(d, boat ? `${boat.planted}年目に赦した降兵が火船を操り、赤壁で大勝` : '赤壁の火計が成功。百万の船団が燃え落ちる', boat ? 10 : 8, boat ? 'karma' : 'choice');
            return { headline: '東南の風！', text: '船団は炎に包まれた。兵力×2.0' };
          },
          () => {
            mulTroops(d, 0.7);
            log(d, '赤壁で風が止み、火計は失敗', 5, 'choice');
            return { headline: '風、吹かず', text: '火は味方の船に回った。兵力-30%' };
          },
        );
      }
      mulTroops(d, 1.2);
      addAmbition(d, 15);
      log(d, '赤壁では降伏を装い、力を蓄えた', 3, 'choice');
      return sure({ headline: '韜晦', text: '兵力×1.2・野望+15' });
    },
  },

  // ③ 因果応報（伏線回収）
  karma_young_hero: {
    id: 'karma_young_hero',
    kind: 'karma',
    build: (s) => {
      const k = s.karma.find((x) => x.id === 'young_hero')!;
      const can = !has(s, 'zhaoyun');
      return {
        id: 'karma_young_hero',
        kind: 'karma',
        title: '恩返し',
        text: `${k.planted}年目に粥を分けた若者が、白馬で駆けつけた――常山の趙子龍！`,
        gid: 'zhaoyun',
        options: [
          opt('take', can ? '配下に迎える' : '兵を預ける', can ? `趙雲が忠誠100で加入${swapNote(s)}` : '兵力×1.5', 'virtue'),
          opt('army', '恩は兵で返してもらう', '兵力×1.6・人望+10', 'neutral'),
        ],
      };
    },
    resolve: (d, key) => {
      const k = d.karma.find((x) => x.id === 'young_hero')!;
      k.paid = true;
      if (key === 'take' && !has(d, 'zhaoyun')) {
        const { replaced } = recruit(d, 'zhaoyun', 100);
        log(d, `${k.planted}年目に救った若者・趙雲が恩返しに参陣`, 10, 'karma');
        return sure({ headline: '常山の趙子龍、推参！', text: `趙雲が忠誠100で加わった${replaced ? `。${gname(replaced)}は去った` : ''}`, recruited: 'zhaoyun' });
      }
      mulTroops(d, key === 'take' ? 1.5 : 1.6);
      if (key === 'army') addVirtue(d, 10);
      log(d, `${k.planted}年目に救った若者が、大軍を連れて恩返し`, 9, 'karma');
      return sure({ headline: '一飯の恩', text: `兵力×${key === 'take' ? '1.5' : '1.6'}` });
    },
  },
  karma_yellow_kin: {
    id: 'karma_yellow_kin',
    kind: 'karma',
    build: (s) => ({
      id: 'karma_yellow_kin',
      kind: 'karma',
      title: '黄天の同胞',
      text: 'かつての黄巾の同胞が、再び黄天の旗を掲げよと迫る',
      gid: 'zhangjiao',
      options: [
        opt('raise', '黄天の旗を掲げる', `兵力×1.7・野望+25／張角が加入${swapNote(s)}`, 'ambition'),
        opt('refuse', '同胞を諭して帰す', '人望+20・兵力×1.2', 'virtue'),
      ],
    }),
    resolve: (d, key) => {
      const k = d.karma.find((x) => x.id === 'yellow_kin')!;
      k.paid = true;
      if (key === 'raise') {
        mulTroops(d, 1.7);
        addAmbition(d, 25);
        const { joined } = recruit(d, 'zhangjiao', 70);
        log(d, `${k.planted}年目の同胞が集い、黄天の旗が再び翻る`, 10, 'karma');
        return sure({ headline: '黄天まさに立つべし', text: `兵力×1.7・野望+25${joined ? '。張角が加わった' : ''}`, recruited: joined ? 'zhangjiao' : undefined });
      }
      addVirtue(d, 20);
      mulTroops(d, 1.2);
      log(d, '黄巾の同胞を諭し、民に帰した', 6, 'karma');
      return sure({ headline: '蒼天の下で', text: '人望+20・兵力×1.2' });
    },
  },
  karma_spared_rival: {
    id: 'karma_spared_rival',
    kind: 'karma',
    build: (s) => {
      const k = s.karma.find((x) => x.id === 'spared_rival' && !x.paid)!;
      const name = gname(k.gid!);
      const rate = clampRate(35 + s.rank * 6 + (s.mode === 'demon' ? 12 : 0) + Math.log2(Math.max(1, s.troops / 10000)) * 8);
      return {
        id: 'karma_spared_rival',
        kind: 'karma',
        title: '宿敵の再来',
        text: `${k.planted}年目に取り逃がした${name}が、大軍で攻め寄せた！`,
        gid: k.gid,
        options: [opt('fight', '迎え撃つ', `勝てば兵力×1.8・${name}を降す／敗れれば兵力-35%`, 'ambition', rate), opt('peace', '和睦する', '兵力-15%・人望+15', 'virtue')],
      };
    },
    resolve: (d, key, rng, inst) => {
      const k = d.karma.find((x) => x.id === 'spared_rival' && !x.paid)!;
      const name = gname(k.gid!);
      if (key === 'fight')
        return gamble(
          rng,
          rateOf(inst, key)!,
          () => {
            k.paid = true;
            mulTroops(d, 1.8);
            const { joined } = recruit(d, k.gid!, 50);
            log(d, `${k.planted}年目に逃した${name}を返り討ちにし、配下に`, 10, 'karma');
            return { headline: '宿敵を下す', text: `兵力×1.8${joined ? `。${name}が配下に（忠誠50）` : ''}`, recruited: joined ? k.gid : undefined };
          },
          () => {
            mulTroops(d, 0.65);
            log(d, `宿敵・${name}に敗れる。決戦で再び相まみえる`, 7, 'karma');
            return { headline: '敗走', text: `兵力-35%。${name}は最後の決戦に現れるだろう…` };
          },
        );
      k.paid = true;
      mulTroops(d, 0.85);
      addVirtue(d, 15);
      log(d, `宿敵・${name}と和睦した`, 5, 'karma');
      return sure({ headline: '和睦', text: '兵力-15%・人望+15' });
    },
  },
  karma_purge_orphan: {
    id: 'karma_purge_orphan',
    kind: 'karma',
    build: (s) => {
      const k = s.karma.find((x) => x.id === 'purge_orphan' && !x.paid)!;
      const rate = clampRate(50 + s.rank * 5 + (s.mode === 'demon' ? 15 : 0));
      return {
        id: 'karma_purge_orphan',
        kind: 'karma',
        title: '遺児の復讐',
        text: `${k.planted}年目に粛清した${gname(k.gid!)}の遺児が兵を挙げた`,
        gid: k.gid,
        options: [opt('crush', '討ち果たす', '勝てば兵力×1.3・野望+15／敗れれば兵力-30%', 'ambition', rate), opt('pardon', '赦して迎える', '人望+20・兵力×1.1', 'virtue')],
      };
    },
    resolve: (d, key, rng, inst) => {
      const k = d.karma.find((x) => x.id === 'purge_orphan' && !x.paid)!;
      k.paid = true;
      if (key === 'crush')
        return gamble(
          rng,
          rateOf(inst, key)!,
          () => {
            mulTroops(d, 1.3);
            addAmbition(d, 15);
            log(d, '粛清の遺児の反乱を鎮めた', 6, 'karma');
            return { headline: '根を断つ', text: '兵力×1.3・野望+15' };
          },
          () => {
            mulTroops(d, 0.7);
            log(d, '粛清の報いか、遺児の軍に大敗', 7, 'karma');
            return { headline: '因果応報', text: '兵力-30%' };
          },
        );
      addVirtue(d, 20);
      mulTroops(d, 1.1);
      log(d, '粛清した将の遺児を赦し、迎え入れた', 6, 'karma');
      return sure({ headline: '恩讐の彼方', text: '人望+20・兵力×1.1' });
    },
  },
  karma_coalition_friend: {
    id: 'karma_coalition_friend',
    kind: 'karma',
    build: () => ({
      id: 'karma_coalition_friend',
      kind: 'karma',
      title: '盟友の危機',
      text: '連合で轡を並べた盟友が窮地に陥り、援軍を求めてきた',
      options: [opt('help', '援軍を送る', '兵力-15%・人望+20／決戦で盟友が味方（+10%）', 'virtue'), opt('abandon', '見捨てて領地を奪う', '兵力×1.5・野望+15', 'ambition')],
    }),
    resolve: (d, key) => {
      const k = d.karma.find((x) => x.id === 'coalition_friend')!;
      k.paid = true;
      if (key === 'help') {
        mulTroops(d, 0.85);
        addVirtue(d, 20);
        setFlag(d, 'ally');
        log(d, `${k.planted}年目の盟友を救い、終生の同盟を結ぶ`, 7, 'karma');
        return sure({ headline: '盟友を救う', text: '兵力-15%・人望+20。最終決戦で盟友が駆けつける' });
      }
      mulTroops(d, 1.5);
      addAmbition(d, 15);
      log(d, '窮地の盟友を見捨て、その領地を奪った', 6, 'karma');
      return sure({ headline: '乱世の習い', text: '兵力×1.5・野望+15' });
    },
  },
  karma_dongzhuo_plot: {
    id: 'karma_dongzhuo_plot',
    kind: 'karma',
    build: (s) => {
      const rate = clampRate(50 + s.virtue * 0.25 + (has(s, 'diaochan') ? 25 : 0));
      return {
        id: 'karma_dongzhuo_plot',
        kind: 'karma',
        title: '董卓暗殺の密謀',
        text: '王允から、董卓を討つ密謀を打ち明けられた',
        gid: 'dongzhuo',
        options: [
          opt('join', '密謀に加わる', '成功で昇進＋兵力×1.5／失敗で兵力-40%', 'virtue', rate),
          opt('betray', '董卓に密告する', `野望+20・董卓が配下に${swapNote(s)}`, 'ambition'),
        ],
      };
    },
    resolve: (d, key, rng, inst) => {
      const k = d.karma.find((x) => x.id === 'dongzhuo_plot')!;
      k.paid = true;
      if (key === 'join')
        return gamble(
          rng,
          rateOf(inst, key)!,
          () => {
            const p = promote(d);
            mulTroops(d, 1.5);
            log(d, '董卓暗殺に成功し、暴政を終わらせた', 9, 'karma');
            return { headline: '暴君、討たる', text: `${p !== undefined ? `${rankName(p)}に昇進！` : ''}兵力×1.5`, promotedTo: p };
          },
          () => {
            mulTroops(d, 0.6);
            log(d, '董卓暗殺の密謀が露見した', 7, 'karma');
            return { headline: '露見', text: '兵力-40%' };
          },
        );
      addAmbition(d, 20);
      const { joined } = recruit(d, 'dongzhuo', 50);
      log(d, '密謀を董卓に売り、その軍を取り込んだ', 8, 'karma');
      return sure({ headline: '裏切りの褒美', text: `野望+20${joined ? '。董卓が配下に' : ''}`, recruited: joined ? 'dongzhuo' : undefined });
    },
  },
  karma_legend_return: {
    id: 'karma_legend_return',
    kind: 'karma',
    build: (s) => {
      const k = s.karma.find((x) => x.id === 'legend_return' && !x.paid)!;
      const name = gname(k.gid!);
      const rate = clampRate(70 + s.virtue * 0.2);
      return {
        id: 'karma_legend_return',
        kind: 'karma',
        title: '再訪',
        text: `${k.planted}年目に断られた${name}を、もう一度訪ねる――`,
        gid: k.gid,
        options: [opt('bow', '三度、頭を下げる', `成功で${name}が忠誠100で加入${swapNote(s)}`, 'virtue', rate), opt('let', 'その志を見送る', '人望+15・兵力×1.2', 'neutral')],
      };
    },
    resolve: (d, key, rng, inst) => {
      const k = d.karma.find((x) => x.id === 'legend_return' && !x.paid)!;
      k.paid = true;
      const name = gname(k.gid!);
      if (key === 'bow')
        return gamble(
          rng,
          rateOf(inst, key)!,
          () => {
            const { replaced } = recruit(d, k.gid!, 100);
            log(d, `三顧の礼。${k.planted}年目に断った${name}がついに仕える`, 10, 'karma');
            return { headline: '三顧の礼', text: `${name}が忠誠100で加わった${replaced ? `。${gname(replaced)}は去った` : ''}`, recruited: k.gid };
          },
          () => {
            addVirtue(d, 10);
            log(d, `${name}は再び首を横に振った`, 4, 'karma');
            return { headline: '縁なし', text: '人望+10' };
          },
        );
      addVirtue(d, 15);
      mulTroops(d, 1.2);
      log(d, `${name}の志を尊重し、見送った`, 4, 'karma');
      return sure({ headline: '君子の交わり', text: '人望+15・兵力×1.2' });
    },
  },
  karma_taoyuan: {
    id: 'karma_taoyuan',
    kind: 'karma',
    build: (s) => ({
      id: 'karma_taoyuan',
      kind: 'karma',
      title: '桃園の誓い',
      text: '桃の花の下、劉備が二人の豪傑を連れてきた。義兄弟の契りを――',
      gid: 'liubei',
      options: [
        opt('oath', '契りを結ぶ', `関羽・張飛が加入（忠誠100）・人望+15${s.retainers.length >= 3 ? '（※配下と交代）' : ''}`, 'virtue'),
        opt('decline', '丁重に断る', '兵力×1.3・野望+10', 'ambition'),
      ],
    }),
    resolve: (d, key) => {
      const k = d.karma.find((x) => x.id === 'taoyuan_oath' && !x.paid)!;
      k.paid = true;
      if (key === 'oath' && has(d, 'liubei')) {
        // 劉備は残し、弱い順に入れ替える
        for (const gid of ['guanyu', 'zhangfei']) {
          if (has(d, gid)) continue;
          if (d.retainers.length >= MAX_RETAINERS) {
            const w = [...d.retainers].filter((r) => r.id !== 'liubei' && r.id !== 'guanyu' && r.id !== 'zhangfei').sort((a, b) => GENERAL_BY_ID[a.id].bonus - GENERAL_BY_ID[b.id].bonus)[0];
            if (w) removeRetainer(d, w.id);
          }
          recruit(d, gid, 100);
        }
        addVirtue(d, 15);
        log(d, '桃園にて劉備・関羽・張飛と義兄弟の契りを結ぶ', 10, 'karma');
        return sure({ headline: '生まれし日は違えども', text: '関羽・張飛が加わった。桃園の誓い成立！', recruited: 'guanyu' });
      }
      mulTroops(d, 1.3);
      addAmbition(d, 10);
      log(d, '劉備の義兄弟の誘いを断った', 4, 'karma');
      return sure({ headline: '我が道を行く', text: '兵力×1.3・野望+10' });
    },
  },
  karma_jade_held: {
    id: 'karma_jade_held',
    kind: 'karma',
    build: (s) => {
      const rate = clampRate(40 + s.rank * 6 + (s.mode === 'demon' ? 12 : 0) + Math.log2(Math.max(1, s.troops / 10000)) * 8);
      return {
        id: 'karma_jade_held',
        kind: 'karma',
        title: '玉璽討伐軍',
        text: '玉璽を奪わんと、諸侯の連合軍が攻め寄せた！',
        symbol: 'jade',
        options: [opt('fight', '迎え撃つ', '勝てば兵力×1.6・野望+10／敗れれば兵力-35%・玉璽を失う', 'ambition', rate), opt('hand', '玉璽を差し出す', '人望+15／禅譲ボーナスを失う', 'virtue')],
      };
    },
    resolve: (d, key, rng, inst) => {
      const k = d.karma.find((x) => x.id === 'jade_held' && !x.paid)!;
      k.paid = true;
      if (key === 'fight')
        return gamble(
          rng,
          rateOf(inst, key)!,
          () => {
            mulTroops(d, 1.6);
            addAmbition(d, 10);
            log(d, '玉璽を狙う連合軍を蹴散らした', 8, 'karma');
            return { headline: '玉璽を守る', text: '兵力×1.6・野望+10' };
          },
          () => {
            mulTroops(d, 0.65);
            clearFlag(d, 'jade_held');
            log(d, '連合軍に敗れ、玉璽を奪われた', 8, 'karma');
            return { headline: '玉璽を失う', text: '兵力-35%。禅譲ボーナスも消えた' };
          },
        );
      addVirtue(d, 15);
      clearFlag(d, 'jade_held');
      log(d, '玉璽を差し出し、戦を避けた', 4, 'karma');
      return sure({ headline: '和をもって', text: '人望+15' });
    },
  },

  // 10年目：最終決戦
  final: {
    id: 'final',
    kind: 'final',
    build: (s) => {
      const rival = rivalOf(s);
      const betrayer = betrayerOf(s);
      const coup = coupRate(s);
      const battle = battleRate(s);
      return {
        id: 'final',
        kind: 'final',
        title: '天下分け目の決断',
        text: `第十年。玉座はひとつ――${rival.grudge ? `${rival.title}が立ちはだかる` : `最強の敵は${rival.title}`}`,
        gid: rival.id,
        warn: betrayer ? `⚠ ${gname(betrayer)}が不穏（忠誠${s.retainers.find((r) => r.id === betrayer)?.loyalty}）：土壇場で裏切るかも（成功率-15%）` : undefined,
        ctx: { rival: rival.id, rivalTitle: rival.title },
        options: [
          opt('coup', s.mode === 'holy' ? '天命の禅譲' : '禅譲クーデター', `帝に位を譲らせる。成功で皇帝（×15）／失敗で逆賊`, 'virtue', coup),
          opt('battle', s.mode === 'demon' ? '魔王の天下決戦' : '天下最終決戦', `${rival.title}との一騎打ち。成功で皇帝＋兵力×1.5`, 'ambition', battle),
        ],
      };
    },
    resolve: (d, key, rng, inst) => {
      const betrayer = betrayerOf(d);
      const rival = String(inst.ctx?.rival ?? '');
      const rate = rateOf(inst, key)!;
      const r = roll(rng, rate);
      if (betrayer) {
        removeRetainer(d, betrayer);
        d.betrayals++;
        log(d, `決戦の直前、${gname(betrayer)}が裏切った`, 7, 'rebel');
      }
      if (key === 'coup') {
        d.final = { kind: 'coup', ok: r.ok, betrayer, fromRank: d.rank };
        if (r.ok) {
          d.rank = EMPEROR;
          log(d, '禅譲を受け、ついに皇帝として即位', 12, 'final');
          return { ok: true, rolled: true, rate, roll: r.roll, headline: '皇帝即位！', text: '帝は震える手で位を譲った。官職倍率×15', promotedTo: EMPEROR, lost: betrayer };
        }
        mulTroops(d, 0.5);
        setFlag(d, 'traitor');
        log(d, '禅譲を迫るも失敗。逆賊の汚名を着る', 11, 'final');
        return { ok: false, rolled: true, rate, roll: r.roll, headline: '逆賊！', text: '近衛兵が蜂起した。兵力-50%', lost: betrayer };
      }
      d.final = { kind: 'battle', ok: r.ok, rival, betrayer, fromRank: d.rank };
      const grudge = d.karma.find((k) => k.gid === rival && (k.id === 'traitor_rival' || k.id === 'spared_rival') && !k.paid);
      if (grudge) grudge.paid = true;
      if (r.ok) {
        d.rank = EMPEROR;
        mulTroops(d, 1.5);
        log(d, `天下決戦で${gname(rival)}を討ち、皇帝に`, 12, 'final');
        return { ok: true, rolled: true, rate, roll: r.roll, headline: '天下統一！', text: `${gname(rival)}を討ち取った。皇帝に即位し兵力×1.5`, promotedTo: EMPEROR, lost: betrayer };
      }
      mulTroops(d, 0.4);
      d.rank = Math.max(0, d.rank - 1);
      log(d, `天下決戦で${gname(rival)}に敗れる`, 11, 'final');
      return { ok: false, rolled: true, rate, roll: r.roll, headline: '敗北…', text: `${gname(rival)}の前に軍は崩れた。兵力-60%・官職-1`, lost: betrayer };
    },
  },
};

/** 時代ごとの分岐（各1回まで） */
export const ERA_FORK: Partial<Record<EraId, string>> = { warlords: 'era_coalition', guandu: 'era_guandu', chibi: 'era_chibi' };

/** 回収できる伏線 → 2択の id（fire_boatman・traitor_rival・jade_gift は受け身の効果だけ） */
export const KARMA_CHOICE: Partial<Record<KarmaId, string>> = {
  young_hero: 'karma_young_hero',
  yellow_kin: 'karma_yellow_kin',
  spared_rival: 'karma_spared_rival',
  purge_orphan: 'karma_purge_orphan',
  coalition_friend: 'karma_coalition_friend',
  dongzhuo_plot: 'karma_dongzhuo_plot',
  legend_return: 'karma_legend_return',
  jade_held: 'karma_jade_held',
  taoyuan_oath: 'karma_taoyuan',
};

