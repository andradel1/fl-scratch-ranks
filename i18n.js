/* i18n.js — language layer shared by every page of Florida Scratch-Off Ranks.

   HOW IT WORKS
   - English text stays written in each page's HTML. That is the fallback, and
     it is what a visitor sees if this file fails to load.
   - Static text is marked with data-i18n (plain text), data-i18n-html (text with
     tags) or data-i18n-attr="title:key;placeholder:key" (attributes). The
     original English is remembered, so switching back restores it exactly.
   - Text built by page scripts (card sentences, dates, numbers) calls
     I18N.t('key', {vars}). English for these lives in DICT.en below.
   - The choice is saved in localStorage ("fsr-lang"). With no saved choice the
     browser's language list decides, and anything unsupported falls back to English.

   ADDING ANOTHER LANGUAGE (e.g. Haitian Creole)
   1. Add an entry to LANGS:  ht: { short: 'HT', name: 'Kreyòl', locale: 'fr-HT', htmlLang: 'ht', flag: FLAGS.ht }
      and draw its flag in FLAGS below (a language with no flag shows its short code instead)
   2. Add DICT.ht by copying DICT.es and translating the values. A key that is
      missing falls back to English, so a partial translation never breaks a page.
   3. Date and number formatting follow LANGS[x].locale. The small helpers at the
      bottom (fmt.large, fmt.bigOneIn, fmt.retire) have per-language words; add a
      branch for the new language there.
   The switcher buttons are generated from LANGS, so nothing in the pages changes.
*/
(function () {
  'use strict';

  var STORAGE_KEY = 'fsr-lang';

  // Flags for the switcher, drawn as small inline pictures (not emoji) so they look
  // the same on every phone and PC. US = English, Brazil = Portuguese (BR), Spain = Spanish.
  function svgUri(body) {
    return 'data:image/svg+xml,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">' + body + '</svg>');
  }
  var usStripes = '';
  for (var si = 0; si < 13; si++) {
    usStripes += '<rect y="' + (si * 20 / 13).toFixed(3) + '" width="20" height="' + (20 / 13 + 0.02).toFixed(3) +
                 '" fill="' + (si % 2 ? '#fff' : '#B22234') + '"/>';
  }
  var usStars = '';
  for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) {
    usStars += '<circle cx="' + (1.7 + c * 2.8) + '" cy="' + (1.9 + r * 3) + '" r=".6" fill="#fff"/>';
  }
  var FLAGS = {
    en: svgUri(usStripes + '<rect width="9" height="10.77" fill="#3C3B6E"/>' + usStars),
    pt: svgUri('<rect width="20" height="20" fill="#009B3A"/>' +
               '<polygon points="10,2.2 18.6,10 10,17.8 1.4,10" fill="#FEDF00"/>' +
               '<circle cx="10" cy="10" r="4.3" fill="#002776"/>' +
               '<path d="M5.9 9.3Q10 8 14.1 10.9" stroke="#fff" stroke-width=".9" fill="none"/>'),
    es: svgUri('<rect width="20" height="20" fill="#AA151B"/><rect y="5" width="20" height="10" fill="#F1BF00"/>')
  };

  var LANGS = {
    en: { short: 'EN', name: 'English',   locale: 'en-US', htmlLang: 'en',    flag: FLAGS.en },
    pt: { short: 'PT', name: 'Português', locale: 'pt-BR', htmlLang: 'pt-BR', flag: FLAGS.pt },
    es: { short: 'ES', name: 'Español',   locale: 'es-US', htmlLang: 'es',    flag: FLAGS.es }
  };

  // ──────────────────────────────────────────────────────────────────────
  // Dictionaries. Values are strings with {name} placeholders, or functions
  // that receive the vars object and return a string.
  // DICT.en holds only text that page scripts build at runtime. English for
  // static text is already in the HTML.
  // ──────────────────────────────────────────────────────────────────────
  var DICT = {};

  DICT.en = {
    // shared
    'c.loadingGames': 'Loading games…',
    'c.allClaimed': 'all claimed',
    'c.na': 'not available',

    // rankings page: header, results, filters
    'hdr.updated': function (v) {
      var d = v.date, hr = d.getHours(), ampm = hr >= 12 ? 'pm' : 'am';
      hr = hr % 12 || 12;
      return 'Update ' + (d.getMonth() + 1) + '.' + d.getDate() + '.' + String(d.getFullYear()).slice(2) + ' ' + hr + ampm;
    },
    'hdr.loading': 'Loading…',
    'res.showing': function (v) {
      return 'Showing ' + v.n + ' active Florida scratch-off game' + (v.n !== 1 ? 's' : '') + ', ranked by estimated value';
    },
    'load.fail': '<p><strong>Could not load game data.</strong></p>' +
      '<p style="margin-top:8px;font-size:13px">Run a local server:<br><br>' +
      '<code style="background:var(--bg);padding:4px 8px;border-radius:6px;font-size:12px">python -m http.server 8080</code><br><br>' +
      'Then open <strong>http://localhost:8080</strong></p>',
    'sort.ev': 'estimated value',
    'sort.prizes': 'prizes remaining',
    'sort.price_asc': 'price, low to high',
    'sort.price_desc': 'price, high to low',

    // health badges
    'health.excellent': '🟢 Excellent',
    'health.good': '🟡 Good',
    'health.low': '🟠 Low prizes',
    'health.none': '🔴 No top prizes',
    'health.unknown': '⚫ Unknown',

    // game card
    'card.rare': '⭐ Rare Find',
    'card.new': '✦ New',
    'card.lastDay': function (v) { return '⏰ Last day ' + v.date; },
    'card.saleEnds': function (v) {
      return 'Sales end ' + v.date + (v.redeem ? ' — winning tickets redeemable until ' + v.redeem : '');
    },
    'card.rankTop': '#{rank} of {total} — top value pick, ranked by {by}',
    'card.rankOther': 'Ranked #{rank} of {total}, sorted by {by}',
    'card.rankOf': '#{rank} of {total} games',
    'card.ticketPrice': '{p} ticket',
    'card.topPrizesCap': 'Top Prizes',
    'card.evScore': 'EV Score',
    'card.outOf': 'out of 100',
    'card.since': 'since {date}',
    'card.perDollar': 'Per $1 spent',
    'card.avgReturn': 'avg return',
    'card.topPrizes': 'Top prizes',
    'card.remaining': 'remaining',
    'card.winAny': 'Win any prize',
    'card.winTop': 'Win the top prize',
    'card.winAnyTip': 'About {n} out of every 100 tickets win some prize. Many of those prizes are small.',
    'card.winTopTip': 'Estimated from the top prizes and tickets still unsold today.',
    'card.btnOpen': 'Analysis & prizes',
    'card.btnClose': 'Hide analysis',
    'card.alt': '{name} scratch-off ticket',
    'card.breakdown': 'Prize breakdown',
    'tbl.prize': 'Prize',
    'tbl.printed': 'Printed',
    'tbl.remaining': 'Remaining',
    'tbl.left': '% Left',
    'card.noDetail': 'Prize details not available.',
    'note.body': 'EV score of <strong>{score}</strong> = statistically getting back <strong>{ev}</strong> per $1 spent across many tickets. This is a long-run average, not a guarantee on any single ticket. Play responsibly.',
    'note.learnEv': '❓ Learn how EV scoring works →',
    'note.learnOdds': '🎟️ What do the odds mean? →',

    // "why did the arrow move" (short line on the card)
    'why.downDip': 'Falling: value dipped since {date}',
    'why.downIncl': 'Falling: prizes claimed since {date}, including {what}',
    'why.downClaim': function (v) {
      var what = (v.qty > 1 ? v.qty + ' × ' : '') + v.label;
      return 'Falling: ' + what + ' prize' + (v.qty > 1 ? 's' : '') + ' claimed ' + (v.since ? 'since ' : '') + v.date;
    },
    'why.upSelling': 'Rising: tickets selling faster than prizes are claimed',
    'why.upNone': 'Rising: no prizes claimed since {date}',

    // analysis paragraphs
    'an.title': '📊 Game Analysis',
    'an.rare': function (v) {
      return '<strong>Rare find:</strong> This game has crossed into unusual territory — the total value of remaining prizes is <span class="highlight">higher than the cost of all remaining tickets</span>. For every $' + v.price + ' you spend, you statistically get back <span class="highlight">' + v.ev + '</span> on average. That almost never happens in scratch-offs.';
    },
    'an.strong': function (v) {
      return '<strong>Strong game:</strong> With an EV score of <span class="highlight">' + v.score + '</span>, this is one of the better-value $' + v.price + ' tickets available in Florida right now. For every dollar you spend, you statistically get back <span class="highlight">' + v.ev + '</span> on average.';
    },
    'an.fair': function (v) {
      return 'This is a <strong>fair-value</strong> game with an EV score of <span class="highlight">' + v.score + '</span>. For every dollar you spend, you statistically get back <span class="highlight">' + v.ev + '</span> on average — close to typical for a $' + v.price + ' scratch-off.';
    },
    'an.below': function (v) {
      return 'With an EV score of <span class="highlight red">' + v.score + '</span>, this game has <strong>below-average value</strong> compared to other active Florida games right now. You statistically get back <span class="highlight red">' + v.ev + '</span> per dollar spent on average.';
    },
    'an.diffMore': '<span class="highlight">{amt} more than it would cost</span>',
    'an.diffLess': '<span class="highlight red">{amt} less than it would cost</span>',
    'an.pool': function (v) {
      return 'There are approximately <strong>' + v.tickets + ' tickets remaining</strong>. At $' + v.price + ' per ticket, buying every remaining ticket would cost <strong>' + v.cost + '</strong>. The total value of remaining prizes is <strong>' + v.prize + '</strong> — ' + v.diff + ' to buy them all.';
    },
    'an.odds': function (v) {
      return '🎟️ <strong>What the odds mean:</strong> <span class="highlight">' + v.any + '</span> — about ' + v.n + ' out of every 100 tickets win <em>some</em> prize. ' + v.small + v.top;
    },
    'an.oddsAllMore': 'Every prize left in this game pays more than the ${price} ticket cost.',
    'an.oddsSmall': function (v) {
      return 'Many of those wins are small: ' + (v.fewer ? 'fewer than 1' : 'about ' + v.n) + ' in every 100 tickets win more than the $' + v.price + ' ticket cost.';
    },
    'an.oddsTop': ' The top prize is far rarer: roughly <span class="highlight">1 in {one}</span> tickets today.',
    'an.top0': 'The <strong>top prize of {val}</strong> has been fully claimed — all {printed} top prizes are gone. This game is still active, but its highest prize is no longer available.',
    'an.top1': 'There is <strong>only 1 top prize of {val} remaining</strong> out of the original {printed}. If you\'re playing for the top prize, this game still has one left — but act quickly.',
    'an.topN': 'There are <strong>{n} top prizes of {val} still available</strong> out of the original {printed} printed. That means {pct}% of top prizes are still in play.',
    'an.building': '<span style="color:var(--text3);font-style:italic">📅 We\'re still building up tracking history for this game (started {date}) — check back soon for claim-date and redemption-rate stats.</span>',
    'an.rate': 'Tickets have sold at an average of <span class="highlight">{rate} per day</span> since we started tracking on {date} ({days} days of data).',
    'an.soldN': '<strong>~{n} tickets</strong> have sold',
    'an.soldNone': 'tickets have continued selling',
    'an.lastTop': '<strong>Last top prize claimed:</strong> {date}. Since then, {sold}. {rate}',
    'an.preTrack': '<strong>Top prize claim history:</strong> at least one was claimed before we started tracking this game — we can\'t pin an exact date for that one. {rate}',
    'an.noClaim': '<strong>Top prize claim history:</strong> none have been claimed since we started tracking — all {printed} remain. {rate}',

    // stats grid
    'st.price': 'Ticket Price',
    'st.tickets': 'Est. Tickets Left',
    'st.pool': 'Prize Pool Left',
    'st.cost': 'Cost of All Left',
    'st.avg': 'Avg Per Ticket',
    'st.pct': '% of Game Left',
    'st.any': 'Win Any Prize',
    'st.lastClaim': 'Last Claim Date',
    'st.before': 'Before {date}',
    'st.none': 'None yet tracked',
    'st.building': 'Building history…',

    // recent claims
    'cl.title': '🏆 Recent Prize Claims',
    'cl.note': 'Dates are the day each prize was claimed. The lottery posts those numbers the next morning.',
    'cl.row': '{date} — {parts} claimed',

    // odds wording
    'odds.oneIn': '1 in {n} ({pct}%)',
    'odds.topOneIn': '≈ 1 in {n}',

    // ended games
    'ended.loading': 'Loading archive…',
    'ended.sub': function (v) {
      return v.n + ' retired game' + (v.n !== 1 ? 's' : '') + ' — final EV score and prize stats from the last snapshot before each one ended.';
    },
    'ended.none': 'No games have ended yet.',
    'ended.meta': '#{num} &nbsp;·&nbsp; {price} &nbsp;·&nbsp; sales ended {ended}',
    'ended.redeem': ' &nbsp;·&nbsp; redeemable until {redeem}',
    'ended.retired': '🔒 Retired',
    'ended.was': ' · was #{rank}',
    'ended.final': 'Final EV',
    'ended.alt': '{name} ticket',
    'ended.gameN': 'Game #{n}',

    // How it works: live examples
    'learn.exLoadingTitle': 'Loading today\'s #1 ranked game…',
    'learn.exLoadingNote': 'Pulling live data from games.json.',
    'learn.exTitle': 'Today\'s #1 ranked game: "{name}" — EV Score {score}',
    'learn.exNote': 'Real, live data — #{rank} of {total} active games. Refreshes daily, so this always matches today\'s actual top game.',
    'learn.exAbove': ' (above 100 = rare find)',
    'learn.exTop': ' (today\'s highest-ranked score)',
    'learn.oddsTitle': 'Today\'s #1 ranked game: "{name}" ({price} ticket)',
    'learn.moreN': 'about {n} in 100 tickets',
    'learn.moreFew': 'fewer than 1 in 100 tickets',
    'learn.unavailable': 'Live example unavailable right now',
    'learn.unavailableNote': 'Could not load games.json — try refreshing.',

    // My Winnings
    'win.select': 'Select a game…',
    'win.loadFail': 'Could not load games — type a name isn\'t supported here, try reloading',
    'win.pickGame': 'Pick a game first.',
    'win.unknown': 'Unknown game',
    'win.remove': 'Remove',
    'win.empty': 'No entries yet — add your first win above.'
  };

  // Brazilian Portuguese. Terms used throughout: raspadinha (scratch-off),
  // bilhete (ticket), prêmio máximo (top prize), chances (odds), resgatar (to claim),
  // VE = Valor Esperado (EV).
  DICT.pt = {
    // ── page chrome shared by all pages ──
    'c.back': '← Voltar ao ranking',
    'c.backText': 'Voltar ao ranking',
    'c.loadingGames': 'Carregando jogos…',
    'c.allClaimed': 'todos resgatados',
    'c.na': 'indisponível',
    // The site name. Shown in every page header; the tab titles below repeat it.
    'brand': 'Classificações de Raspadinha da Flórida',

    // ── rankings page: static ──
    'page.title': 'Classificações de Raspadinha da Flórida — As melhores raspadinhas hoje',
    'meta.desc': 'Encontre as melhores raspadinhas da Flórida, classificadas por valor esperado e prêmios restantes. Atualizado diariamente com dados oficiais da Loteria da Flórida.',
    'hdr.sub': 'Análises da Loteria da Flórida',
    'nav.how': '❓ Como funciona',
    'nav.ended': '📜 Jogos encerrados',
    'nav.winnings': '🏆 Meus ganhos',
    'stat.active': 'Jogos<br>ativos',
    'stat.top': 'Prêmios máximos<br>restantes',
    'stat.ev': 'Melhor valor<br>esperado (VE)',
    'ctl.price': 'Preço',
    'ctl.all': 'Todos',
    'ctl.new': '⭐ Novos',
    'ctl.expiring': '⏰ Encerrando',
    'ctl.searchTitle': 'Buscar pelo nome do jogo',
    'ctl.searchPh': 'Digite o nome do jogo…',
    'ctl.sort': 'Ordenar por',
    'ctl.sortEv': 'Melhor valor',
    'ctl.sortPrizes': 'Mais prêmios',
    'ctl.sortPriceUp': 'Preço ↑',
    'ctl.sortPriceDown': 'Preço ↓',
    'empty.none': 'Nenhum jogo corresponde aos filtros.',
    'empty.reset': 'Limpar todos os filtros',
    'foot.edu': '<strong>A Loteria da Flórida</strong> oferece diversos jogos de sorteio e bilhetes de raspadinha. A arrecadação apoia programas de educação em toda a Flórida, incluindo o <strong>Programa de Bolsas Bright Futures.</strong>',
    'foot.disclaimer': 'Dados obtidos de <a href="https://floridalottery.com" target="_blank" rel="noopener">floridalottery.com</a> apenas para fins informativos. Sem vínculo com a Loteria da Flórida. Raspadinhas são jogos de azar — o valor esperado é uma média estatística, não um retorno garantido. Jogue com responsabilidade. Linha de ajuda para jogo problemático: <strong>1-888-ADMIT-IT</strong>. Apenas para maiores de 18 anos.',

    // ── rankings page: built at runtime ──
    'hdr.updated': function (v) {
      var d = v.date, p = function (n) { return String(n).padStart(2, '0'); };
      return 'Atualizado ' + p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + String(d.getFullYear()).slice(2) + ' ' + d.getHours() + 'h';
    },
    'hdr.loading': 'Carregando…',
    'res.showing': function (v) {
      return v.n === 1
        ? 'Mostrando 1 jogo ativo de raspadinha da Flórida, classificado por valor estimado'
        : 'Mostrando ' + v.n + ' jogos ativos de raspadinha da Flórida, classificados por valor estimado';
    },
    'load.fail': '<p><strong>Não foi possível carregar os dados dos jogos.</strong></p>' +
      '<p style="margin-top:8px;font-size:13px">Execute um servidor local:<br><br>' +
      '<code style="background:var(--bg);padding:4px 8px;border-radius:6px;font-size:12px">python -m http.server 8080</code><br><br>' +
      'Depois abra <strong>http://localhost:8080</strong></p>',
    'sort.ev': 'valor estimado',
    'sort.prizes': 'prêmios restantes',
    'sort.price_asc': 'preço, do menor ao maior',
    'sort.price_desc': 'preço, do maior ao menor',

    'health.excellent': '🟢 Excelente',
    'health.good': '🟡 Bom',
    'health.low': '🟠 Poucos prêmios',
    'health.none': '🔴 Sem prêmios máximos',
    'health.unknown': '⚫ Desconhecido',

    'card.rare': '⭐ Achado raro',
    'card.new': '✦ Novo',
    'card.lastDay': function (v) { return '⏰ Último dia ' + v.date; },
    'card.saleEnds': function (v) {
      return 'Vendas encerram em ' + v.date + (v.redeem ? ' — bilhetes premiados podem ser resgatados até ' + v.redeem : '');
    },
    'card.rankTop': '#{rank} de {total} — entre as melhores escolhas em valor, classificado por {by}',
    'card.rankOther': 'Posição #{rank} de {total}, ordenado por {by}',
    'card.rankOf': '#{rank} de {total} jogos',
    'card.ticketPrice': 'bilhete de {p}',
    'card.topPrizesCap': 'Prêmios máximos',
    'card.evScore': 'Pontuação VE',
    'card.outOf': 'de 100',
    'card.since': 'desde {date}',
    'card.perDollar': 'Por $1 gasto',
    'card.avgReturn': 'retorno médio',
    'card.topPrizes': 'Prêmios máximos',
    'card.remaining': 'restantes',
    'card.winAny': 'Ganhar algum prêmio',
    'card.winTop': 'Ganhar o prêmio máximo',
    'card.winAnyTip': 'Cerca de {n} em cada 100 bilhetes ganham algum prêmio. Muitos desses prêmios são pequenos.',
    'card.winTopTip': 'Estimativa com base nos prêmios máximos e nos bilhetes ainda não vendidos hoje.',
    'card.btnOpen': 'Análise e prêmios',
    'card.btnClose': 'Ocultar análise',
    'card.alt': 'Bilhete de raspadinha {name}',
    'card.breakdown': 'Detalhes dos prêmios',
    'tbl.prize': 'Prêmio',
    'tbl.printed': 'Impressos',
    'tbl.remaining': 'Restantes',
    'tbl.left': '% restante',
    'card.noDetail': 'Detalhes dos prêmios indisponíveis.',
    'note.body': 'Pontuação VE de <strong>{score}</strong> = receber de volta, em média estatística, <strong>{ev}</strong> para cada $1 gasto ao longo de muitos bilhetes. É uma média de longo prazo, não uma garantia para um bilhete específico. Jogue com responsabilidade.',
    'note.learnEv': '❓ Entenda como a pontuação VE funciona →',
    'note.learnOdds': '🎟️ O que significam as chances? →',

    'why.downDip': 'Em queda: o valor caiu desde {date}',
    'why.downIncl': 'Em queda: prêmios resgatados desde {date}, incluindo {what}',
    'why.downClaim': function (v) {
      var when = (v.since ? 'desde ' : 'em ') + v.date;
      return v.qty > 1
        ? 'Em queda: ' + v.qty + ' prêmios de ' + v.label + ' resgatados ' + when
        : 'Em queda: prêmio de ' + v.label + ' resgatado ' + when;
    },
    'why.upSelling': 'Em alta: os bilhetes estão vendendo mais rápido do que os prêmios são resgatados',
    'why.upNone': 'Em alta: nenhum prêmio resgatado desde {date}',
    // Longer versions. English uses the sentence the scraper writes; other
    // languages rebuild it from the same data (see reasonLong in index.html).
    'why.long.down': function (v) {
      var more = v.others > 0 ? ' (mais ' + v.others + (v.others === 1 ? ' outro resgate' : ' outros resgates') + ')' : '';
      return 'Um prêmio de ' + v.label + ' foi resgatado' + more + ' desde ' + v.date + ' — isso puxou a pontuação para baixo.';
    },
    'why.long.dipped': 'A pontuação caiu desde {date}, mas nenhum resgate grande se destaca — provavelmente vários resgates menores somados.',
    'why.long.upClaims': 'Alguns prêmios foram resgatados desde {date}, mas as vendas de bilhetes foram mais rápidas — o conjunto de prêmios restantes ficou relativamente mais valioso.',
    'why.long.upNone': 'Nenhum resgate relevante desde {date} — conforme os bilhetes continuam sendo vendidos, os prêmios restantes se dividem entre menos bilhetes, o que eleva a pontuação.',

    'an.title': '📊 Análise do jogo',
    'an.rare': function (v) {
      return '<strong>Achado raro:</strong> Este jogo entrou em território incomum — o valor total dos prêmios restantes é <span class="highlight">maior que o custo de todos os bilhetes restantes</span>. Para cada $' + v.price + ' gastos, você recebe de volta, em média estatística, <span class="highlight">' + v.ev + '</span>. Isso quase nunca acontece em raspadinhas.';
    },
    'an.strong': function (v) {
      return '<strong>Jogo forte:</strong> Com pontuação VE de <span class="highlight">' + v.score + '</span>, este é um dos bilhetes de $' + v.price + ' com melhor valor disponíveis na Flórida agora. Para cada dólar gasto, você recebe de volta, em média estatística, <span class="highlight">' + v.ev + '</span>.';
    },
    'an.fair': function (v) {
      return 'Este é um jogo de <strong>valor razoável</strong>, com pontuação VE de <span class="highlight">' + v.score + '</span>. Para cada dólar gasto, você recebe de volta, em média estatística, <span class="highlight">' + v.ev + '</span> — próximo do típico para uma raspadinha de $' + v.price + '.';
    },
    'an.below': function (v) {
      return 'Com pontuação VE de <span class="highlight red">' + v.score + '</span>, este jogo tem <strong>valor abaixo da média</strong> em comparação com os outros jogos ativos da Flórida no momento. Em média, você recebe de volta <span class="highlight red">' + v.ev + '</span> para cada dólar gasto.';
    },
    'an.diffMore': '<span class="highlight">{amt} a mais do que custaria</span>',
    'an.diffLess': '<span class="highlight red">{amt} a menos do que custaria</span>',
    'an.pool': function (v) {
      return 'Restam aproximadamente <strong>' + v.tickets + ' bilhetes</strong>. A $' + v.price + ' por bilhete, comprar todos os bilhetes restantes custaria <strong>' + v.cost + '</strong>. O valor total dos prêmios restantes é <strong>' + v.prize + '</strong> — ' + v.diff + ' para comprá-los todos.';
    },
    'an.odds': function (v) {
      return '🎟️ <strong>O que significam as chances:</strong> <span class="highlight">' + v.any + '</span> — cerca de ' + v.n + ' em cada 100 bilhetes ganham <em>algum</em> prêmio. ' + v.small + v.top;
    },
    'an.oddsAllMore': 'Todos os prêmios que restam neste jogo pagam mais do que o bilhete de ${price}.',
    'an.oddsSmall': function (v) {
      return 'Muitos desses prêmios são pequenos: ' + (v.fewer ? 'menos de 1' : 'cerca de ' + v.n) + ' em cada 100 bilhetes ganham mais do que o custo do bilhete de $' + v.price + '.';
    },
    'an.oddsTop': function (v) {
      // "1 em 2,7 milhões de bilhetes", but "1 em 300.000 bilhetes"
      return ' O prêmio máximo é muito mais raro: aproximadamente <span class="highlight">1 em ' + v.one + '</span> ' +
        (/milh/.test(v.one) ? 'de ' : '') + 'bilhetes hoje.';
    },
    'an.top0': function (v) {
      var gone = v.printed === 1 ? 'o único prêmio máximo acabou' : 'os ' + v.printed + ' prêmios máximos acabaram';
      return 'O <strong>prêmio máximo de ' + v.val + '</strong> foi totalmente resgatado — ' + gone + '. Este jogo ainda está ativo, mas o prêmio mais alto não está mais disponível.';
    },
    'an.top1': 'Resta <strong>apenas 1 prêmio máximo de {val}</strong> dos {printed} originais. Se você joga pelo prêmio máximo, este jogo ainda tem um — mas aja rápido.',
    'an.topN': 'Ainda há <strong>{n} prêmios máximos de {val} disponíveis</strong> dos {printed} impressos originalmente. Isso significa que {pct}% dos prêmios máximos ainda estão em jogo.',
    'an.building': '<span style="color:var(--text3);font-style:italic">📅 Ainda estamos montando o histórico deste jogo (iniciado em {date}) — volte em breve para ver datas de resgate e ritmo de vendas.</span>',
    'an.rate': 'Os bilhetes vendem, em média, <span class="highlight">{rate} por dia</span> desde que começamos o acompanhamento, em {date} ({days} dias de dados).',
    'an.soldN': '<strong>~{n} bilhetes</strong> foram vendidos',
    'an.soldNone': 'os bilhetes continuaram sendo vendidos',
    'an.lastTop': '<strong>Último prêmio máximo resgatado:</strong> {date}. Desde então, {sold}. {rate}',
    'an.preTrack': '<strong>Histórico de resgates do prêmio máximo:</strong> pelo menos um foi resgatado antes de começarmos a acompanhar este jogo — não conseguimos determinar a data exata. {rate}',
    'an.noClaim': function (v) {
      var left = !v.printed ? 'todos continuam disponíveis' : v.printed === 1 ? 'ele continua disponível' : 'todos os ' + v.printed + ' continuam disponíveis';
      return '<strong>Histórico de resgates do prêmio máximo:</strong> nenhum foi resgatado desde que começamos o acompanhamento — ' + left + '. ' + v.rate;
    },

    'st.price': 'Preço do bilhete',
    'st.tickets': 'Bilhetes restantes (est.)',
    'st.pool': 'Prêmios restantes',
    'st.cost': 'Custo de todos',
    'st.avg': 'Média por bilhete',
    'st.pct': '% do jogo restante',
    'st.any': 'Ganhar algum prêmio',
    'st.lastClaim': 'Último resgate',
    'st.before': 'Antes de {date}',
    'st.none': 'Nenhum registrado',
    'st.building': 'Montando histórico…',

    'cl.title': '🏆 Resgates recentes',
    'cl.note': 'As datas são o dia em que cada prêmio foi resgatado. A loteria publica esses números na manhã seguinte.',
    'cl.row': function (v) { return v.date + ' — ' + v.parts + (v.n > 1 ? ' resgatados' : ' resgatado'); },

    'odds.oneIn': '1 em {n} ({pct}%)',
    'odds.topOneIn': '≈ 1 em {n}',

    // ── Ended games ──
    'ended.title': '📜 Jogos encerrados',
    'ended.titleTag': 'Jogos encerrados — Classificações de Raspadinha da Flórida',
    'ended.metaDesc': 'Arquivo de raspadinhas aposentadas da Flórida — pontuação VE final e estatísticas de prêmios do último registro antes de cada jogo encerrar.',
    'ended.empty': 'Nenhum jogo encerrou desde que este arquivo começou a ser registrado. Volte depois que o próximo jogo for aposentado.',
    'ended.loading': 'Carregando arquivo…',
    'ended.sub': function (v) {
      return v.n + (v.n !== 1 ? ' jogos aposentados' : ' jogo aposentado') + ' — pontuação VE final e estatísticas de prêmios do último registro antes de cada um encerrar.';
    },
    'ended.none': 'Nenhum jogo encerrou ainda.',
    'ended.meta': '#{num} &nbsp;·&nbsp; {price} &nbsp;·&nbsp; vendas encerradas em {ended}',
    'ended.redeem': ' &nbsp;·&nbsp; resgate até {redeem}',
    'ended.retired': '🔒 Aposentado',
    'ended.was': ' · era #{rank}',
    'ended.final': 'VE final',
    'ended.alt': 'Bilhete {name}',
    'ended.gameN': 'Jogo #{n}',

    // ── How it works ──
    'learn.titleTag': 'Como funciona — Classificações de Raspadinha da Flórida',
    'learn.metaDesc': 'Veja como o site Classificações de Raspadinha da Flórida calcula o valor esperado e classifica as raspadinhas. Entenda a matemática por trás de jogar com mais inteligência.',
    'learn.title': 'Como funciona',
    'learn.sub': 'Entenda a matemática por trás de jogar raspadinhas com mais inteligência',
    'learn.s1.title': '🎯 A versão simples',
    'learn.s1.p1': 'Nem todas as raspadinhas são iguais. Algumas têm chances muito melhores que outras — e essas chances mudam todos os dias, conforme os prêmios são resgatados.',
    'learn.s1.p2': 'A Flórida é obrigada por lei a publicar exatamente quantos prêmios restam em cada jogo, com atualização diária. Lemos esses dados toda manhã e classificamos todos os jogos ativos, do melhor ao pior, usando uma pontuação simples.',
    'learn.s1.rule': '<strong>A regra:</strong> jogue apenas o jogo que está no topo da lista. É aquele em que o seu dólar rende mais agora, com base nos prêmios que restam hoje.',
    'learn.s2.title': '📊 O que significa a Pontuação VE',
    'learn.s2.p1': 'VE significa <strong>Valor Esperado</strong> (EV, em inglês). A pontuação mostra quantos centavos você recebe de volta, em média, para cada dólar gasto.',
    'learn.s2.p2': 'Uma Pontuação VE de <strong>76</strong> significa que, estatisticamente, você recebe de volta <strong>$0,76</strong> para cada $1 gasto — ao longo de muitos bilhetes e do tempo. Uma pontuação de <strong>103</strong> significa que os prêmios restantes valem mais do que o custo de todos os bilhetes restantes somados.',
    'learn.ex.price': 'Preço do bilhete',
    'learn.ex.tickets': 'Bilhetes restantes (estimativa)',
    'learn.ex.prize': 'Valor total dos prêmios restantes',
    'learn.ex.cost': 'Custo de todos os bilhetes restantes',
    'learn.ex.diff': 'Prêmios superam o custo em',
    'learn.ex.score': 'Pontuação VE',
    'learn.s2.callout': '<strong>Pontuação acima de 100?</strong> É raro. Significa que, se você pudesse comprar todos os bilhetes restantes, teria lucro garantido. Quem conta cartas em cassinos usa o mesmo tipo de matemática — e os cassinos os expulsam por isso.',
    'learn.odds.title': '🎟️ O que significam as chances?',
    'learn.odds.p1': 'A Loteria da Flórida imprime as chances assim: <strong>"1:3,91"</strong>. Leia como <strong>"1 em 3,91"</strong>: a cada 3,91 bilhetes, cerca de 1 ganha um prêmio. Isso é aproximadamente <strong>1 em 4</strong>, ou cerca de <strong>26 em cada 100</strong> bilhetes. Este site mostra assim: <strong>1 em 4 (26%)</strong>.',
    'learn.odds.p2': 'Um jeito rápido de converter: divida 100 pelo segundo número. 1:2 é 50%, 1:4 é 25%, 1:5 é 20%, 1:10 é 10%.',
    'learn.odds.callout': '<strong>Duas ressalvas.</strong> Primeiro, "algum prêmio" inclui ganhos minúsculos, e alguns apenas devolvem o preço do bilhete — então ganhar não é o mesmo que sair no lucro. Segundo, as chances são uma média de muitos bilhetes. "1 em 4" não significa que todo quarto bilhete ganha. Você pode perder dez seguidos ou ganhar duas vezes seguidas.',
    'learn.odds.p3': 'O <strong>prêmio máximo</strong> é um número diferente, bem menor. Estimamos com base em quantos prêmios máximos e bilhetes restam hoje, então ele muda conforme o jogo vende.',
    'learn.odds.note': 'Números reais e atualizados do jogo nº 1 de hoje.',
    'learn.odds.any': 'Ganhar algum prêmio',
    'learn.odds.more': 'Ganhar mais do que o custo do bilhete',
    'learn.odds.top': 'Ganhar o prêmio máximo',
    'learn.s3.title': '🧮 A matemática (leitura opcional)',
    'learn.s3.p1': 'Você não precisa entender isto para usar o ranking. Mas, se tiver curiosidade:',
    'learn.s3.callout': '<strong>Passo 1 — Total de bilhetes restantes</strong><br>= Total de prêmios restantes ÷ (1 ÷ chance geral)<br><br><strong>Passo 2 — Valor esperado por dólar</strong><br>= Soma de (valor de cada prêmio × prêmios restantes ÷ total de bilhetes restantes) ÷ preço do bilhete<br><br><strong>Passo 3 — Pontuação VE</strong><br>= Valor esperado por dólar × 100',
    'learn.s3.p2': 'A Flórida atualiza a contagem de prêmios todos os dias, conforme os bilhetes premiados são resgatados nas lojas. Nosso programa lê o site oficial da Loteria da Flórida toda manhã e recalcula todas as pontuações com os números mais recentes.',
    'learn.s4.title': '⚡ Como usar este site',
    'learn.s4.1': '<strong>Confira o ranking todos os dias.</strong> O jogo nº 1 muda conforme os prêmios são resgatados. Um jogo ótimo hoje pode cair amanhã.',
    'learn.s4.2': '<strong>Filtre pelo seu orçamento.</strong> Use os botões de preço para ver só jogos de $1, $5, $10 — o que couber no seu bolso.',
    'learn.s4.3': '<strong>Veja o selo de saúde dos prêmios.</strong> 🟢 Excelente significa que a maioria dos prêmios máximos ainda está disponível. 🔴 Sem prêmios máximos significa que o dinheiro grande já saiu — evite esses jogos, mesmo que o VE pareça razoável.',
    'learn.s4.4': '<strong>Fique de olho nos jogos que estão saindo.</strong> Jogos marcados com ⏰ Último dia [data] estão sendo descontinuados. Depois que saem, acabou — junto com os prêmios não resgatados.',
    'learn.faq.title': '❓ Perguntas frequentes',
    'learn.faq.q1': 'Uma pontuação VE alta garante que eu vou ganhar?',
    'learn.faq.a1': 'Não. O VE é uma média estatística de milhares de bilhetes, não uma promessa para um bilhete específico. Mesmo o jogo mais bem classificado vende, na maioria, bilhetes perdedores. A pontuação só indica qual jogo oferece o melhor retorno estatístico ao longo de muitas jogadas.',
    'learn.faq.q2': 'De onde vêm os dados?',
    'learn.faq.a2': 'Diretamente do site oficial da Loteria da Flórida (floridalottery.com). A Flórida é obrigada por lei a publicar a contagem de prêmios restantes de cada jogo ativo. Lemos esses dados toda manhã e recalculamos todas as pontuações automaticamente. A loteria publica a contagem de cada dia durante a noite, então toda data de resgate neste site é o dia em que o prêmio foi realmente resgatado, um dia antes da atualização da manhã que o mostrou.',
    'learn.faq.q3': 'Por que a pontuação muda todo dia?',
    'learn.faq.a3': 'Porque prêmios são resgatados todos os dias. Conforme os bilhetes premiados são trocados nas lojas, a Flórida atualiza a contagem de prêmios restantes. Quando um prêmio grande é resgatado, a pontuação VE do jogo normalmente cai. Quando são resgatados principalmente prêmios pequenos, a pontuação pode até subir um pouco.',
    'learn.faq.q4': 'O que significa a seta ▲ ou ▼ ao lado da pontuação?',
    'learn.faq.a4': 'A seta mostra para que lado a pontuação se moveu por último, e a data é quando isso aconteceu. Cada seta vem com uma linha no cartão explicando o motivo.<br><br><strong>▼ Em queda, por exemplo "prêmio de $50.000 resgatado em 2 de set.":</strong> um prêmio grande saiu do jogo, então o dinheiro que ainda está em disputa diminuiu mais rápido do que o número de bilhetes restantes.<br><br><strong>▲ Em alta:</strong> os bilhetes estão vendendo mais rápido do que os prêmios são resgatados, então os prêmios que continuam no jogo se dividem entre menos bilhetes.<br><br>Sem seta significa que ainda não registramos mudança na pontuação desse jogo.',
    'learn.faq.q5': 'O que significa "Último dia [data]"?',
    'learn.faq.a5': 'A Flórida às vezes define uma data final de vendas para jogos mais antigos. Depois dessa data, as lojas não podem mais vender esses bilhetes. Se um jogo de que você gosta tem uma data de encerramento próxima, os prêmios restantes ficam mais difíceis de encontrar — mas a matemática do VE pode até melhorar, já que restam menos bilhetes.',
    'learn.faq.q6': 'Este site tem vínculo com a Loteria da Flórida?',
    'learn.faq.a6': 'Não. O site Classificações de Raspadinha da Flórida é independente e apenas informativo. Usamos dados públicos de floridalottery.com apenas para fins informativos. Não temos vínculo com a Loteria da Flórida, nem somos endossados ou operados por ela.',
    'learn.responsible': '<strong>Jogue com responsabilidade.</strong> Raspadinhas são jogos de azar. Nenhuma estratégia garante vitória. Se o jogo está afetando a sua vida, ligue para a linha de ajuda para jogo problemático da Flórida: <strong>1-888-ADMIT-IT</strong>. Apenas para maiores de 18 anos.',
    'learn.footer': 'Dados obtidos de floridalottery.com apenas para fins informativos. Sem vínculo com a Loteria da Flórida.',
    'learn.exLoadingTitle': 'Carregando o jogo nº 1 de hoje…',
    'learn.exLoadingNote': 'Buscando dados ao vivo de games.json.',
    'learn.exTitle': 'Jogo nº 1 de hoje: "{name}" — Pontuação VE {score}',
    'learn.exNote': 'Dados reais e ao vivo — nº {rank} de {total} jogos ativos. Atualiza diariamente, então sempre corresponde ao jogo que está no topo hoje.',
    'learn.exAbove': ' (acima de 100 = achado raro)',
    'learn.exTop': ' (maior pontuação de hoje)',
    'learn.oddsTitle': 'Jogo nº 1 de hoje: "{name}" (bilhete de {price})',
    'learn.moreN': 'cerca de {n} em 100 bilhetes',
    'learn.moreFew': 'menos de 1 em 100 bilhetes',
    'learn.unavailable': 'Exemplo ao vivo indisponível no momento',
    'learn.unavailableNote': 'Não foi possível carregar games.json — tente atualizar a página.',

    // ── My Winnings ──
    'win.titleTag': 'Meus ganhos — Classificações de Raspadinha da Flórida',
    'win.metaDesc': 'Seu registro pessoal de ganhos com raspadinhas — salvo como um arquivo que você envia ao repositório, igual aos dados do próprio site.',
    'win.title': '🏆 Meus ganhos',
    'win.sub': 'Seu registro pessoal — não são dados públicos do site, são só seus.',
    'win.how': '<strong>Como funciona:</strong> esta página não tem servidor próprio, então não consegue salvar direto no repositório como o coletor automático faz. Adicione os registros abaixo, depois clique em <strong>"Baixar my-winnings.json"</strong> e coloque esse arquivo na pasta do seu projeto, como em qualquer outra atualização de arquivo — faça commit e push como de costume.',
    'win.summary': '📊 Resumo',
    'win.totalWon': 'Total ganho',
    'win.totalSpent': 'Total gasto',
    'win.net': 'Saldo',
    'win.add': '➕ Adicionar registro',
    'win.game': 'Jogo',
    'win.date': 'Data',
    'win.spent': 'Valor gasto',
    'win.spentPh': 'preço do bilhete',
    'win.won': 'Valor ganho',
    'win.notes': 'Observações (opcional)',
    'win.notesPh': 'ex.: segundo prêmio no bilhete, comprado em...',
    'win.addBtn': 'Adicionar registro',
    'win.history': '📜 Histórico',
    'win.download': 'Baixar my-winnings.json',
    'win.select': 'Selecione um jogo…',
    'win.loadFail': 'Não foi possível carregar os jogos — digitar um nome não é suportado aqui, tente recarregar a página',
    'win.pickGame': 'Escolha um jogo primeiro.',
    'win.unknown': 'Jogo desconhecido',
    'win.remove': 'Remover',
    'win.empty': 'Nenhum registro ainda — adicione seu primeiro ganho acima.'
  };

  // Spanish for Florida's Spanish-speaking readers. Terms follow the Florida
  // Lottery's own Spanish site (floridalottery.com/es): Raspaditos (scratch-offs),
  // billete (ticket), premio mayor (top prize), probabilidades (odds),
  // reclamar (to claim), VE = Valor Esperado (EV). Numbers and money use the
  // US style (1,234.56) because that is how US Spanish readers see them.
  DICT.es = {
    // ── page chrome shared by all pages ──
    'c.back': '← Volver al ranking',
    'c.backText': 'Volver al ranking',
    'c.loadingGames': 'Cargando juegos…',
    'c.allClaimed': 'todos reclamados',
    'c.na': 'no disponible',
    // The site name. Shown in every page header; the tab titles below repeat it.
    'brand': 'Ranking de Raspaditos de Florida',

    // ── rankings page: static ──
    'page.title': 'Ranking de Raspaditos de Florida — Los mejores Raspaditos de hoy',
    'meta.desc': 'Encuentra los mejores Raspaditos de Florida, ordenados por valor esperado y premios restantes. Se actualiza todos los días con datos oficiales de la Lotería de la Florida.',
    'hdr.sub': 'Análisis de la Lotería',
    'nav.how': '❓ Cómo funciona',
    'nav.ended': '📜 Juegos finalizados',
    'nav.winnings': '🏆 Mis premios',
    'stat.active': 'Juegos<br>activos',
    'stat.top': 'Premios mayores<br>restantes',
    'stat.ev': 'Mejor valor<br>esperado (VE)',
    'ctl.price': 'Precio',
    'ctl.all': 'Todos',
    'ctl.new': '⭐ Nuevos',
    'ctl.expiring': '⏰ Por terminar',
    'ctl.searchTitle': 'Buscar por nombre del juego',
    'ctl.searchPh': 'Escribe el nombre de un juego…',
    'ctl.sort': 'Ordenar por',
    'ctl.sortEv': 'Mejor valor',
    'ctl.sortPrizes': 'Más premios',
    'ctl.sortPriceUp': 'Precio ↑',
    'ctl.sortPriceDown': 'Precio ↓',
    'empty.none': 'Ningún juego coincide con tus filtros.',
    'empty.reset': 'Borrar todos los filtros',
    'foot.edu': '<strong>La Lotería de la Florida</strong> ofrece varios juegos de sorteo y billetes Raspaditos. Lo recaudado apoya programas de educación en todo el estado, incluido el <strong>Programa de Becas Bright Futures.</strong>',
    'foot.disclaimer': 'Datos tomados de <a href="https://floridalottery.com" target="_blank" rel="noopener">floridalottery.com</a> solo con fines informativos. Sin relación con la Lotería de la Florida. Los Raspaditos son juegos de azar: el valor esperado es un promedio estadístico, no un retorno garantizado. Juega con responsabilidad. Línea de ayuda para el juego problemático: <strong>1-888-ADMIT-IT</strong>. Solo para mayores de 18 años.',

    // ── rankings page: built at runtime ──
    'hdr.updated': function (v) {
      var d = v.date, hr = d.getHours(), ap = hr >= 12 ? 'p. m.' : 'a. m.';
      hr = hr % 12 || 12;
      var md = d.toLocaleDateString('es-US', { month: 'short', day: 'numeric' });
      return 'Actualizado ' + md + ', ' + hr + '\u00A0' + ap.replace(' ', '\u00A0');
    },
    'hdr.loading': 'Cargando…',
    'res.showing': function (v) {
      return v.n === 1
        ? 'Mostrando 1 juego activo de Raspaditos de Florida, ordenado por valor estimado'
        : 'Mostrando ' + v.n + ' juegos activos de Raspaditos de Florida, ordenados por valor estimado';
    },
    'load.fail': '<p><strong>No se pudieron cargar los datos de los juegos.</strong></p>' +
      '<p style="margin-top:8px;font-size:13px">Ejecuta un servidor local:<br><br>' +
      '<code style="background:var(--bg);padding:4px 8px;border-radius:6px;font-size:12px">python -m http.server 8080</code><br><br>' +
      'Luego abre <strong>http://localhost:8080</strong></p>',
    'sort.ev': 'valor estimado',
    'sort.prizes': 'premios restantes',
    'sort.price_asc': 'precio, de menor a mayor',
    'sort.price_desc': 'precio, de mayor a menor',

    'health.excellent': '🟢 Excelente',
    'health.good': '🟡 Bueno',
    'health.low': '🟠 Pocos premios',
    'health.none': '🔴 Sin premios mayores',
    'health.unknown': '⚫ Desconocido',

    'card.rare': '⭐ Hallazgo raro',
    'card.new': '✦ Nuevo',
    'card.lastDay': function (v) { return '⏰ Último día ' + v.date; },
    'card.saleEnds': function (v) {
      return 'Las ventas terminan el ' + v.date + (v.redeem ? ' — los billetes ganadores se pueden cobrar hasta el ' + v.redeem : '');
    },
    'card.rankTop': 'N.º {rank} de {total} — de las mejores opciones en valor, ordenado por {by}',
    'card.rankOther': 'Puesto n.º {rank} de {total}, ordenado por {by}',
    'card.rankOf': 'N.º {rank} de {total} juegos',
    'card.ticketPrice': 'billete de {p}',
    'card.topPrizesCap': 'Premios mayores',
    'card.evScore': 'Puntuación VE',
    'card.outOf': 'de 100',
    'card.since': 'desde el {date}',
    'card.perDollar': 'Por cada $1 gastado',
    'card.avgReturn': 'retorno promedio',
    'card.topPrizes': 'Premios mayores',
    'card.remaining': 'restantes',
    'card.winAny': 'Ganar algún premio',
    'card.winTop': 'Ganar el premio mayor',
    'card.winAnyTip': 'Unos {n} de cada 100 billetes ganan algún premio. Muchos de esos premios son pequeños.',
    'card.winTopTip': 'Cálculo basado en los premios mayores y los billetes que aún no se han vendido hoy.',
    'card.btnOpen': 'Análisis y premios',
    'card.btnClose': 'Ocultar análisis',
    'card.alt': 'Billete Raspadito {name}',
    'card.breakdown': 'Detalle de premios',
    'tbl.prize': 'Premio',
    'tbl.printed': 'Impresos',
    'tbl.remaining': 'Restantes',
    'tbl.left': '% restante',
    'card.noDetail': 'Detalle de premios no disponible.',
    'note.body': 'Una puntuación VE de <strong>{score}</strong> significa que, en promedio estadístico, recuperas <strong>{ev}</strong> por cada $1 gastado a lo largo de muchos billetes. Es un promedio a largo plazo, no una garantía para un billete en particular. Juega con responsabilidad.',
    'note.learnEv': '❓ Aprende cómo funciona la puntuación VE →',
    'note.learnOdds': '🎟️ ¿Qué significan las probabilidades? →',

    'why.downDip': 'A la baja: el valor bajó desde el {date}',
    'why.downIncl': 'A la baja: premios reclamados desde el {date}, incluido {what}',
    'why.downClaim': function (v) {
      var when = (v.since ? 'desde el ' : 'el ') + v.date;
      return v.qty > 1
        ? 'A la baja: ' + v.qty + ' premios de ' + v.label + ' reclamados ' + when
        : 'A la baja: premio de ' + v.label + ' reclamado ' + when;
    },
    'why.upSelling': 'Al alza: los billetes se venden más rápido de lo que se reclaman los premios',
    'why.upNone': 'Al alza: no se ha reclamado ningún premio desde el {date}',
    // Longer versions. English uses the sentence the scraper writes; other
    // languages rebuild it from the same data (see reasonLong in index.html).
    'why.long.down': function (v) {
      var more = v.others > 0 ? ' (y ' + v.others + (v.others === 1 ? ' reclamo más' : ' reclamos más') + ')' : '';
      return 'Se reclamó un premio de ' + v.label + more + ' desde el ' + v.date + ', lo que bajó la puntuación.';
    },
    'why.long.dipped': 'La puntuación bajó desde el {date}, pero no destaca ningún reclamo grande; probablemente fueron varios reclamos pequeños sumados.',
    'why.long.upClaims': 'Se reclamaron algunos premios desde el {date}, pero los billetes se vendieron más rápido, así que los premios que quedan valen relativamente más.',
    'why.long.upNone': 'No ha habido reclamos importantes desde el {date}. A medida que se siguen vendiendo billetes, los premios restantes se reparten entre menos billetes, y eso sube la puntuación.',

    'an.title': '📊 Análisis del juego',
    'an.rare': function (v) {
      return '<strong>Hallazgo raro:</strong> Este juego entró en un terreno poco común: el valor total de los premios restantes es <span class="highlight">mayor que el costo de todos los billetes restantes</span>. Por cada $' + v.price + ' que gastas, recuperas en promedio estadístico <span class="highlight">' + v.ev + '</span>. Eso casi nunca pasa con los Raspaditos.';
    },
    'an.strong': function (v) {
      return '<strong>Juego sólido:</strong> Con una puntuación VE de <span class="highlight">' + v.score + '</span>, este es uno de los billetes de $' + v.price + ' con mejor valor en Florida ahora mismo. Por cada dólar que gastas, recuperas en promedio estadístico <span class="highlight">' + v.ev + '</span>.';
    },
    'an.fair': function (v) {
      return 'Este es un juego de <strong>valor razonable</strong>, con una puntuación VE de <span class="highlight">' + v.score + '</span>. Por cada dólar que gastas, recuperas en promedio estadístico <span class="highlight">' + v.ev + '</span>, algo normal para un Raspadito de $' + v.price + '.';
    },
    'an.below': function (v) {
      return 'Con una puntuación VE de <span class="highlight red">' + v.score + '</span>, este juego tiene un <strong>valor por debajo del promedio</strong> frente a los demás juegos activos de Florida en este momento. En promedio, recuperas <span class="highlight red">' + v.ev + '</span> por cada dólar gastado.';
    },
    'an.diffMore': '<span class="highlight">{amt} más de lo que costaría</span>',
    'an.diffLess': '<span class="highlight red">{amt} menos de lo que costaría</span>',
    'an.pool': function (v) {
      return 'Quedan aproximadamente <strong>' + v.tickets + ' billetes</strong>. A $' + v.price + ' cada uno, comprar todos los billetes restantes costaría <strong>' + v.cost + '</strong>. El valor total de los premios restantes es <strong>' + v.prize + '</strong>, es decir, ' + v.diff + ' para comprarlos todos.';
    },
    'an.odds': function (v) {
      return '🎟️ <strong>Qué significan las probabilidades:</strong> <span class="highlight">' + v.any + '</span> — unos ' + v.n + ' de cada 100 billetes ganan <em>algún</em> premio. ' + v.small + v.top;
    },
    'an.oddsAllMore': 'Todos los premios que quedan en este juego pagan más que el billete de ${price}.',
    'an.oddsSmall': function (v) {
      return 'Muchos de esos premios son pequeños: ' + (v.fewer ? 'menos de 1' : 'unos ' + v.n) + ' de cada 100 billetes ganan más que el costo del billete de $' + v.price + '.';
    },
    'an.oddsTop': function (v) {
      // "1 de cada 2.7 millones de billetes", but "1 de cada 300,000 billetes"
      return ' El premio mayor es mucho más raro: aproximadamente <span class="highlight">1 de cada ' + v.one + '</span> ' +
        (/mill/.test(v.one) ? 'de ' : '') + 'billetes hoy.';
    },
    'an.top0': function (v) {
      var gone = v.printed === 1 ? 'el único premio mayor ya no está' : 'los ' + v.printed + ' premios mayores ya no están';
      return 'El <strong>premio mayor de ' + v.val + '</strong> se reclamó por completo: ' + gone + '. Este juego sigue activo, pero su premio más alto ya no está disponible.';
    },
    'an.top1': 'Queda <strong>solo 1 premio mayor de {val}</strong> de los {printed} originales. Si juegas por el premio mayor, este juego todavía tiene uno, pero no esperes mucho.',
    'an.topN': 'Todavía hay <strong>{n} premios mayores de {val} disponibles</strong> de los {printed} impresos originalmente. Eso significa que el {pct}% de los premios mayores sigue en juego.',
    'an.building': '<span style="color:var(--text3);font-style:italic">📅 Todavía estamos armando el historial de este juego (desde el {date}). Vuelve pronto para ver fechas de reclamo y ritmo de ventas.</span>',
    'an.rate': 'Los billetes se han vendido a un promedio de <span class="highlight">{rate} por día</span> desde que empezamos el seguimiento el {date} ({days} días de datos).',
    'an.soldN': 'se han vendido <strong>~{n} billetes</strong>',
    'an.soldNone': 'se han seguido vendiendo billetes',
    'an.lastTop': '<strong>Último premio mayor reclamado:</strong> {date}. Desde entonces, {sold}. {rate}',
    'an.preTrack': '<strong>Historial de reclamos del premio mayor:</strong> al menos uno se reclamó antes de que empezáramos a seguir este juego, y no podemos precisar la fecha exacta. {rate}',
    'an.noClaim': function (v) {
      var left = !v.printed ? 'todos siguen disponibles' : v.printed === 1 ? 'sigue disponible' : 'los ' + v.printed + ' siguen disponibles';
      return '<strong>Historial de reclamos del premio mayor:</strong> no se ha reclamado ninguno desde que empezamos el seguimiento; ' + left + '. ' + v.rate;
    },

    'st.price': 'Precio del billete',
    'st.tickets': 'Billetes restantes (est.)',
    'st.pool': 'Premios restantes',
    'st.cost': 'Costo de todos',
    'st.avg': 'Promedio por billete',
    'st.pct': '% del juego restante',
    'st.any': 'Ganar algún premio',
    'st.lastClaim': 'Último reclamo',
    'st.before': 'Antes del {date}',
    'st.none': 'Ninguno registrado',
    'st.building': 'Armando historial…',

    'cl.title': '🏆 Premios reclamados recientemente',
    'cl.note': 'Las fechas son el día en que se reclamó cada premio. La lotería publica esos números a la mañana siguiente.',
    'cl.row': function (v) { return v.date + ' — ' + v.parts + (v.n > 1 ? ' reclamados' : ' reclamado'); },

    'odds.oneIn': '1 de cada {n} ({pct}%)',
    'odds.topOneIn': '≈ 1 de cada {n}',

    // ── Ended games ──
    'ended.title': '📜 Juegos finalizados',
    'ended.titleTag': 'Juegos finalizados — Ranking de Raspaditos de Florida',
    'ended.metaDesc': 'Archivo de Raspaditos retirados de Florida: puntuación VE final y estadísticas de premios del último registro antes de que terminara cada juego.',
    'ended.empty': 'Ningún juego ha terminado desde que empezó este archivo. Vuelve cuando se retire el próximo juego.',
    'ended.loading': 'Cargando archivo…',
    'ended.sub': function (v) {
      return v.n + (v.n !== 1 ? ' juegos retirados' : ' juego retirado') + ' — puntuación VE final y estadísticas de premios del último registro antes de que terminara cada uno.';
    },
    'ended.none': 'Todavía no ha terminado ningún juego.',
    'ended.meta': 'N.º {num} &nbsp;·&nbsp; {price} &nbsp;·&nbsp; ventas terminadas el {ended}',
    'ended.redeem': ' &nbsp;·&nbsp; se puede cobrar hasta el {redeem}',
    'ended.retired': '🔒 Retirado',
    'ended.was': ' · era el n.º {rank}',
    'ended.final': 'VE final',
    'ended.alt': 'Billete {name}',
    'ended.gameN': 'Juego n.º {n}',

    // ── How it works ──
    'learn.titleTag': 'Cómo funciona — Ranking de Raspaditos de Florida',
    'learn.metaDesc': 'Conoce cómo Ranking de Raspaditos de Florida calcula el valor esperado y ordena los Raspaditos. Entiende las matemáticas para jugar con más cabeza.',
    'learn.title': 'Cómo funciona',
    'learn.sub': 'Entiende las matemáticas detrás de jugar Raspaditos con más inteligencia',
    'learn.s1.title': '🎯 La versión sencilla',
    'learn.s1.p1': 'No todos los Raspaditos son iguales. Algunos tienen probabilidades mucho mejores que otros, y esas probabilidades cambian todos los días a medida que se reclaman los premios.',
    'learn.s1.p2': 'La ley obliga a Florida a publicar cuántos premios quedan exactamente en cada juego, y esa cifra se actualiza a diario. Leemos esos datos cada mañana y ordenamos todos los juegos activos, del mejor al peor, con una puntuación sencilla.',
    'learn.s1.rule': '<strong>La regla:</strong> juega solo el juego que está en primer lugar. Es donde tu dólar rinde más ahora mismo, según los premios que quedan hoy.',
    'learn.s2.title': '📊 Qué significa la puntuación VE',
    'learn.s2.p1': 'VE significa <strong>Valor Esperado</strong> (EV, en inglés). La puntuación indica cuántos centavos recuperas en promedio por cada dólar que gastas.',
    'learn.s2.p2': 'Una puntuación VE de <strong>76</strong> significa que, estadísticamente, recuperas <strong>$0.76</strong> por cada $1 gastado, a lo largo de muchos billetes y del tiempo. Una puntuación de <strong>103</strong> significa que los premios que quedan valen más que el costo de todos los billetes restantes juntos.',
    'learn.ex.price': 'Precio del billete',
    'learn.ex.tickets': 'Billetes restantes (estimado)',
    'learn.ex.prize': 'Valor total de los premios restantes',
    'learn.ex.cost': 'Costo de todos los billetes restantes',
    'learn.ex.diff': 'Los premios superan el costo en',
    'learn.ex.score': 'Puntuación VE',
    'learn.s2.callout': '<strong>¿Puntuación por encima de 100?</strong> Es raro. Significa que, si pudieras comprar todos los billetes restantes, tendrías una ganancia segura. Quienes cuentan cartas en los casinos usan el mismo tipo de matemáticas, y los casinos los sacan por eso.',
    'learn.odds.title': '🎟️ ¿Qué significan las probabilidades?',
    'learn.odds.p1': 'La Lotería de la Florida imprime las probabilidades así: <strong>"1:3.91"</strong>. Léelo como <strong>"1 de cada 3.91"</strong>: de cada 3.91 billetes, aproximadamente 1 gana un premio. Eso es casi <strong>1 de cada 4</strong>, o unos <strong>26 de cada 100</strong> billetes. Este sitio lo muestra así: <strong>1 de cada 4 (26%)</strong>.',
    'learn.odds.p2': 'Una forma rápida de convertirlo: divide 100 entre el segundo número. 1:2 es 50%, 1:4 es 25%, 1:5 es 20%, 1:10 es 10%.',
    'learn.odds.callout': '<strong>Dos advertencias.</strong> Primero, "algún premio" incluye ganancias muy pequeñas, y algunas solo devuelven el precio del billete; así que ganar no es lo mismo que salir con ganancia. Segundo, las probabilidades son un promedio de muchos billetes. "1 de cada 4" no significa que cada cuarto billete gane. Puedes perder diez seguidos o ganar dos veces seguidas.',
    'learn.odds.p3': 'El <strong>premio mayor</strong> es otro número, mucho más pequeño. Lo calculamos según cuántos premios mayores y cuántos billetes quedan hoy, así que cambia a medida que el juego se vende.',
    'learn.odds.note': 'Números reales y en vivo del juego n.º 1 de hoy.',
    'learn.odds.any': 'Ganar algún premio',
    'learn.odds.more': 'Ganar más de lo que cuesta el billete',
    'learn.odds.top': 'Ganar el premio mayor',
    'learn.s3.title': '🧮 Las matemáticas (lectura opcional)',
    'learn.s3.p1': 'No necesitas entender esto para usar el ranking. Pero si tienes curiosidad:',
    'learn.s3.callout': '<strong>Paso 1 — Billetes que quedan</strong><br>= Total de premios restantes ÷ (1 ÷ probabilidad general)<br><br><strong>Paso 2 — Valor esperado por dólar</strong><br>= Suma de (valor de cada premio × premios restantes ÷ total de billetes restantes) ÷ precio del billete<br><br><strong>Paso 3 — Puntuación VE</strong><br>= Valor esperado por dólar × 100',
    'learn.s3.p2': 'Florida actualiza el conteo de premios todos los días, a medida que se cobran los billetes ganadores en las tiendas. Nuestro programa lee el sitio oficial de la Lotería de la Florida cada mañana y recalcula todas las puntuaciones con las cifras más recientes.',
    'learn.s4.title': '⚡ Cómo usar este sitio',
    'learn.s4.1': '<strong>Revisa el ranking todos los días.</strong> El juego n.º 1 cambia a medida que se reclaman los premios. Un juego excelente hoy puede bajar mañana.',
    'learn.s4.2': '<strong>Filtra según tu presupuesto.</strong> Usa los botones de precio para ver solo juegos de $1, $5, $10, lo que te convenga.',
    'learn.s4.3': '<strong>Mira la insignia de salud de los premios.</strong> 🟢 Excelente significa que la mayoría de los premios mayores sigue disponible. 🔴 Sin premios mayores significa que el dinero grande ya salió: evita esos juegos aunque el VE parezca razonable.',
    'learn.s4.4': '<strong>Atento a los juegos que están por terminar.</strong> Los juegos marcados con ⏰ Último día [fecha] se están retirando. Cuando salen, se acabó, junto con los premios que no se hayan reclamado.',
    'learn.faq.title': '❓ Preguntas frecuentes',
    'learn.faq.q1': '¿Una puntuación VE alta garantiza que voy a ganar?',
    'learn.faq.a1': 'No. El VE es un promedio estadístico de miles de billetes, no una promesa para un billete en particular. Incluso el juego mejor ubicado vende, en su mayoría, billetes perdedores. La puntuación solo indica qué juego ofrece el mejor retorno estadístico a lo largo de muchas jugadas.',
    'learn.faq.q2': '¿De dónde salen los datos?',
    'learn.faq.a2': 'Directamente del sitio oficial de la Lotería de la Florida (floridalottery.com). La ley obliga a Florida a publicar el conteo de premios restantes de cada juego activo. Leemos esos datos cada mañana y recalculamos todas las puntuaciones automáticamente. La lotería publica el conteo de cada día durante la noche, así que cada fecha de reclamo en este sitio es el día en que el premio realmente se reclamó, un día antes de la actualización de la mañana que lo mostró.',
    'learn.faq.q3': '¿Por qué cambia la puntuación todos los días?',
    'learn.faq.a3': 'Porque todos los días se reclaman premios. A medida que se cobran los billetes ganadores en las tiendas, Florida actualiza el conteo de premios restantes. Cuando se reclama un premio grande, la puntuación VE del juego normalmente baja. Cuando se reclaman sobre todo premios pequeños, la puntuación incluso puede subir un poco.',
    'learn.faq.q4': '¿Qué significa la flecha ▲ o ▼ junto a la puntuación?',
    'learn.faq.a4': 'La flecha muestra hacia dónde se movió la puntuación por última vez, y la fecha es cuándo ocurrió. Cada flecha trae una línea en la tarjeta que explica el motivo.<br><br><strong>▼ A la baja, por ejemplo "premio de $50,000 reclamado el 2 de sep.":</strong> un premio grande salió del juego, así que el dinero que sigue en juego bajó más rápido que el número de billetes que quedan.<br><br><strong>▲ Al alza:</strong> los billetes se están vendiendo más rápido de lo que se reclaman los premios, así que los premios que siguen en el juego se reparten entre menos billetes.<br><br>Sin flecha significa que todavía no hemos registrado ningún cambio en la puntuación de ese juego.',
    'learn.faq.q5': '¿Qué significa "Último día [fecha]"?',
    'learn.faq.a5': 'A veces Florida fija una fecha final de ventas para los juegos más antiguos. Después de esa fecha, las tiendas ya no pueden vender esos billetes. Si un juego que te gusta tiene una fecha de cierre cercana, los premios que quedan serán más difíciles de encontrar, aunque las matemáticas del VE incluso pueden mejorar porque quedan menos billetes.',
    'learn.faq.q6': '¿Este sitio tiene relación con la Lotería de la Florida?',
    'learn.faq.a6': 'No. Ranking de Raspaditos de Florida es independiente y solo informativo. Usamos datos públicos de floridalottery.com solo con fines informativos. No tenemos relación con la Lotería de la Florida, ni ella nos respalda ni nos opera.',
    'learn.responsible': '<strong>Juega con responsabilidad.</strong> Los Raspaditos son juegos de azar. Ninguna estrategia garantiza ganar. Si el juego te está afectando, llama a la línea de ayuda para el juego problemático de Florida: <strong>1-888-ADMIT-IT</strong>. Solo para mayores de 18 años.',
    'learn.footer': 'Datos tomados de floridalottery.com solo con fines informativos. Sin relación con la Lotería de la Florida.',
    'learn.exLoadingTitle': 'Cargando el juego n.º 1 de hoy…',
    'learn.exLoadingNote': 'Obteniendo datos en vivo de games.json.',
    'learn.exTitle': 'Juego n.º 1 de hoy: "{name}" — Puntuación VE {score}',
    'learn.exNote': 'Datos reales y en vivo: n.º {rank} de {total} juegos activos. Se actualiza a diario, así que siempre coincide con el juego que va primero hoy.',
    'learn.exAbove': ' (por encima de 100 = hallazgo raro)',
    'learn.exTop': ' (la puntuación más alta de hoy)',
    'learn.oddsTitle': 'Juego n.º 1 de hoy: "{name}" (billete de {price})',
    'learn.moreN': 'unos {n} de cada 100 billetes',
    'learn.moreFew': 'menos de 1 de cada 100 billetes',
    'learn.unavailable': 'Ejemplo en vivo no disponible por ahora',
    'learn.unavailableNote': 'No se pudo cargar games.json. Intenta actualizar la página.',

    // ── My Winnings ──
    'win.titleTag': 'Mis premios — Ranking de Raspaditos de Florida',
    'win.metaDesc': 'Tu registro personal de premios de Raspaditos, guardado como un archivo que subes al repositorio, igual que los datos del propio sitio.',
    'win.title': '🏆 Mis premios',
    'win.sub': 'Tu registro personal. No son datos públicos del sitio, son solo tuyos.',
    'win.how': '<strong>Cómo funciona:</strong> esta página no tiene servidor propio, así que no puede guardar directamente en el repositorio como lo hace el programa automático. Agrega tus registros abajo, luego toca <strong>"Descargar my-winnings.json"</strong> y pon ese archivo en la carpeta de tu proyecto, como cualquier otra actualización de archivo: haz commit y push como de costumbre.',
    'win.summary': '📊 Resumen',
    'win.totalWon': 'Total ganado',
    'win.totalSpent': 'Total gastado',
    'win.net': 'Balance',
    'win.add': '➕ Agregar registro',
    'win.game': 'Juego',
    'win.date': 'Fecha',
    'win.spent': 'Monto gastado',
    'win.spentPh': 'precio del billete',
    'win.won': 'Monto ganado',
    'win.notes': 'Notas (opcional)',
    'win.notesPh': 'p. ej.: segundo premio en el billete, comprado en...',
    'win.addBtn': 'Agregar registro',
    'win.history': '📜 Historial',
    'win.download': 'Descargar my-winnings.json',
    'win.select': 'Selecciona un juego…',
    'win.loadFail': 'No se pudieron cargar los juegos. Escribir un nombre no es posible aquí; intenta recargar la página',
    'win.pickGame': 'Primero elige un juego.',
    'win.unknown': 'Juego desconocido',
    'win.remove': 'Eliminar',
    'win.empty': 'Todavía no hay registros. Agrega tu primer premio arriba.'
  };

  // ──────────────────────────────────────────────────────────────────────
  // State
  // ──────────────────────────────────────────────────────────────────────
  var lang = detect();
  var listeners = [];

  function detect() {
    try {
      var saved = localStorage.getItem(STORAGE_KEY);
      if (saved && LANGS[saved]) return saved;
    } catch (e) { /* private window or blocked storage: fall through */ }
    var prefs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'en'];
    for (var i = 0; i < prefs.length; i++) {
      var code = String(prefs[i]).toLowerCase().slice(0, 2);
      if (LANGS[code]) return code;
    }
    return 'en';
  }

  function locale() { return LANGS[lang].locale; }

  // t('key', {vars}) — falls back to English, then to the key itself.
  function t(key, vars) {
    var v = DICT[lang] && DICT[lang][key];
    if (v == null) v = DICT.en[key];
    if (v == null) return key;
    if (typeof v === 'function') return v(vars || {});
    return String(v).replace(/\{(\w+)\}/g, function (m, k) {
      return vars && vars[k] != null ? vars[k] : m;
    });
  }

  // Static text only: returns null when this language has no entry, so the
  // page keeps its own HTML.
  function lookup(key) {
    var d = DICT[lang];
    if (d && d[key] != null) return typeof d[key] === 'function' ? d[key]({}) : d[key];
    return null;
  }

  // ──────────────────────────────────────────────────────────────────────
  // Applying translations to the page
  // ──────────────────────────────────────────────────────────────────────
  function apply(root) {
    root = root || document;
    var els = root.querySelectorAll('[data-i18n],[data-i18n-html],[data-i18n-attr]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var o = el._i18n || (el._i18n = { attrs: {} });
      var k = el.getAttribute('data-i18n');
      if (k) {
        if (o.text === undefined) o.text = el.textContent;
        var v = lookup(k);
        el.textContent = v != null ? v : o.text;
      }
      k = el.getAttribute('data-i18n-html');
      if (k) {
        if (o.html === undefined) o.html = el.innerHTML;
        var h = lookup(k);
        el.innerHTML = h != null ? h : o.html;
      }
      k = el.getAttribute('data-i18n-attr');
      if (k) {
        k.split(';').forEach(function (pair) {
          var p = pair.split(':');
          if (p.length < 2) return;
          var attr = p[0].trim(), key = p[1].trim();
          if (o.attrs[attr] === undefined) o.attrs[attr] = el.getAttribute(attr);
          var a = lookup(key);
          el.setAttribute(attr, a != null ? a : o.attrs[attr]);
        });
      }
    }
  }

  // ──────────────────────────────────────────────────────────────────────
  // Language switcher (round flags), drawn into every [data-lang-switch] element
  // ──────────────────────────────────────────────────────────────────────
  function injectStyle() {
    if (document.getElementById('i18n-style')) return;
    var s = document.createElement('style');
    s.id = 'i18n-style';
    s.textContent =
      '.lang-switch{display:inline-flex;border:1px solid rgba(255,255,255,.4);border-radius:99px;overflow:hidden;flex-shrink:0}' +
      '.lang-switch button{font:inherit;font-size:12px;font-weight:800;letter-spacing:.04em;color:rgba(255,255,255,.85);' +
      'background:transparent;border:0;padding:0 8px;min-width:36px;height:34px;cursor:pointer;' +
      'display:inline-flex;align-items:center;justify-content:center}' +
      '.lang-switch button+button{border-left:1px solid rgba(255,255,255,.25)}' +
      '.lang-switch button[aria-pressed=\"true\"]{background:#fff;color:#0d4a35}' +
      '.lang-switch button:focus-visible{outline:2px solid #fff;outline-offset:-3px}' +
      '.lang-switch img{width:18px;height:18px;border-radius:50%;display:block;box-shadow:0 0 0 1px rgba(0,0,0,.18);' +
      'opacity:.8}' +
      '.lang-switch button[aria-pressed=\"true\"] img{opacity:1}' +
      '.hdr-right{display:flex;align-items:center;gap:14px;flex-shrink:0}' +
      '@media(max-width:520px){.hdr-right{flex-direction:column-reverse;align-items:flex-end;gap:8px}}';
    document.head.appendChild(s);
  }

  function mountSwitchers() {
    var slots = document.querySelectorAll('[data-lang-switch]');
    for (var i = 0; i < slots.length; i++) {
      var slot = slots[i];
      slot.innerHTML = '';
      var wrap = document.createElement('div');
      wrap.className = 'lang-switch';
      wrap.setAttribute('role', 'group');
      wrap.setAttribute('aria-label', 'Language / Idioma');
      Object.keys(LANGS).forEach(function (code) {
        var b = document.createElement('button');
        b.type = 'button';
        if (LANGS[code].flag) {
          var img = document.createElement('img');
          img.src = LANGS[code].flag;
          img.alt = '';
          img.width = 18; img.height = 18;
          b.appendChild(img);
        } else {
          b.textContent = LANGS[code].short;
        }
        b.title = LANGS[code].name;
        b.setAttribute('aria-label', LANGS[code].name);
        b.setAttribute('data-lang', code);
        b.setAttribute('aria-pressed', code === lang ? 'true' : 'false');
        b.addEventListener('click', function () { setLang(code); });
        wrap.appendChild(b);
      });
      slot.appendChild(wrap);
    }
  }

  function syncSwitchers() {
    var bs = document.querySelectorAll('.lang-switch button');
    for (var i = 0; i < bs.length; i++) {
      bs[i].setAttribute('aria-pressed', bs[i].getAttribute('data-lang') === lang ? 'true' : 'false');
    }
  }

  function setLang(code) {
    if (!LANGS[code] || code === lang) return;
    lang = code;
    try { localStorage.setItem(STORAGE_KEY, code); } catch (e) { /* not saved, still works for this visit */ }
    document.documentElement.lang = LANGS[lang].htmlLang;
    apply();
    syncSwitchers();
    listeners.forEach(function (fn) { try { fn(lang); } catch (e) { if (window.console) console.error(e); } });
  }

  function onChange(fn) { listeners.push(fn); }

  // Call once, near the top of each page's own script (the DOM is parsed by then).
  function init() {
    injectStyle();
    document.documentElement.lang = LANGS[lang].htmlLang;
    mountSwitchers();
    apply();
    return lang;
  }

  // ──────────────────────────────────────────────────────────────────────
  // Locale-aware formatting. English output is kept identical to what the
  // pages produced before translation existed.
  // ──────────────────────────────────────────────────────────────────────
  var MONTHS = { january: 0, february: 1, march: 2, april: 3, may: 4, june: 5, july: 6,
                 august: 7, september: 8, october: 9, november: 10, december: 11 };

  function num(n, opts) {
    if (n == null || isNaN(n)) return '—';
    return Number(n).toLocaleString(locale(), opts);
  }
  function money(n) { return '$' + num(Math.round(n)); }
  function money2(n) { return '$' + num(Number(Number(n).toFixed(2)), { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

  // Accepts "2026-11-26" or the lottery's own "October 23, 2026".
  function parseDate(s) {
    if (!s) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (m) return { d: new Date(+m[1], +m[2] - 1, +m[3], 12), iso: true };
    m = /^([A-Za-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})$/.exec(String(s).trim());
    if (m && MONTHS[m[1].toLowerCase()] != null) {
      return { d: new Date(+m[3], MONTHS[m[1].toLowerCase()], +m[2], 12), iso: false };
    }
    return null;
  }
  function date(s, withYear) {
    var p = parseDate(s);
    if (!p) return s || '';
    // The lottery's own English text is already readable; leave it as written.
    if (!p.iso && lang === 'en') return s;
    var o = { month: 'short', day: 'numeric' };
    if (withYear) o.year = 'numeric';
    return p.d.toLocaleDateString(locale(), o);
  }
  // Short date, or '' when the input isn't a date (rankings page behavior).
  function shortDate(s) { return parseDate(s) ? date(s, false) : ''; }

  // The lottery's end-of-sales date comes as "12.18.26" (month.day.year).
  function retire(s) {
    if (!s || lang === 'en') return s;
    var m = /^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/.exec(s);
    if (!m) return s;
    if (lang === 'es') {
      var yr = m[3].length === 2 ? 2000 + (+m[3]) : +m[3];
      return new Date(yr, +m[1] - 1, +m[2], 12).toLocaleDateString(locale(), { month: 'short', day: 'numeric', year: 'numeric' });
    }
    var p = function (x) { return String(x).padStart(2, '0'); };
    return p(m[2]) + '/' + p(m[1]) + '/' + m[3];
  }

  // $15,000,000 → "$15,000,000" in English and Spanish, "$15.000.000" in Portuguese.
  // Anything that isn't a plain dollar amount is left alone.
  function prizeLabel(label) {
    if (lang === 'en' || !label) return label;
    if (!/^\$[\d,]+(\.\d+)?$/.test(label)) return label;
    var raw = label.replace(/[$,]/g, '');
    var dec = raw.indexOf('.') >= 0 ? raw.split('.')[1].length : 0;
    return '$' + num(parseFloat(raw), { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }

  // Compact amounts: "$15.0M" / "$150K" in English, "$15 mi" / "$150 mil" in Portuguese.
  function large(n) {
    if (n == null) return '—';
    if (lang === 'es') {
      if (n >= 1e6) return '$' + num(n / 1e6, { maximumFractionDigits: 1 }) + ' M';
      if (n >= 1e3) return '$' + num(n / 1e3, { maximumFractionDigits: 0 }) + ' mil';
      return '$' + num(n);
    }
    if (lang === 'pt') {
      if (n >= 1e6) return '$' + num(n / 1e6, { maximumFractionDigits: 1 }) + ' mi';
      if (n >= 1e3) return '$' + num(n / 1e3, { maximumFractionDigits: 0 }) + ' mil';
      return '$' + num(n);
    }
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(0) + 'K';
    return '$' + n.toLocaleString(locale());
  }

  // "1 in 4" odds. Whole numbers read best, but below 3.5 rounding would make
  // the percent look wrong (1 in 3 isn't 34%), so keep one decimal there.
  function oneIn(n) {
    if (n >= 3.5) return String(Math.round(n));
    return num(Number(n.toFixed(1)), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }
  function bigOneIn(n) {
    if (n >= 1e6) {
      var m = n / 1e6;
      var txt = num(m >= 100 ? Math.round(m) : Number(m.toFixed(1)), { minimumFractionDigits: 0, maximumFractionDigits: 1 });
      if (lang === 'pt') return txt + (m < 2 ? ' milhão' : ' milhões');
      if (lang === 'es') return txt + (m < 2 ? ' millón' : ' millones');
      return txt + ' million';
    }
    if (n >= 100) {
      var p = Math.pow(10, Math.floor(Math.log10(n)) - 1);   // 2 significant figures
      return num(Math.round(n / p) * p);
    }
    return String(Math.round(n));
  }

  window.I18N = {
    LANGS: LANGS,
    DICT: DICT,
    get lang() { return lang; },
    get locale() { return locale(); },
    t: t,
    apply: apply,
    init: init,
    setLang: setLang,
    onChange: onChange,
    fmt: {
      num: num, money: money, money2: money2, date: date, shortDate: shortDate,
      retire: retire, prizeLabel: prizeLabel, large: large, oneIn: oneIn, bigOneIn: bigOneIn
    }
  };
})();
