// Dados locais. As requisições de API e de mídia externa nunca saem do navegador.
export function exampleData() {
  const now = Date.now();
  const date = (days = 0) => new Date(now + days * 86400000).toISOString();
  const books = ['O problema dos três corpos', 'Projeto Hail Mary', 'A mão esquerda da escuridão'].map((title, i) => ({
    id: String(i + 1), title, author: ['Cixin Liu', 'Andy Weir', 'Ursula K. Le Guin'][i],
    totalPages: 384, readPages: i === 0 ? 228 : 0, status: i === 0 ? 'READING' : 'WANT_TO_READ', createdAt: date(-4)
  }));
  const trip = { id: 1, destination: 'Buenos Aires', startDate: date(14).slice(0, 10), endDate: date(21).slice(0, 10), itinerary: [] };
  const episode = {
    seasonNumber: 2, episodeNumber: 4, name: 'Novas coordenadas', airDate: date(-1).slice(0,10),
    overview: 'Uma nova pista aparece.', stillPath: null, watched: false,
  };
  return {
    '/notifications': [{ id: '1', type: 'F1', message: 'A classificação começa em breve.', isRead: false, createdAt: date() }],
    '/gaming/steam/profile': { personaName: 'Lucas', steamId: 'demo' },
    '/gaming/steam/library': { response: { game_count: 2, games: [
      { appid: 1, name: 'Corrida do ano', playtime_forever: 240 },
      { appid: 2, name: 'Município', playtime_forever: 180 },
    ] } },
    '/gaming/radar/episodes/to-watch': [{
      tmdbId: '1', title: 'Fronteiras do tempo', posterUrl: null, nextToWatch: episode,
      unwatchedCount: 5, totalAiredEpisodes: 8, episodes: [episode], status: 'Returning Series'
    }],
    '/gaming/weather/current': ['Belo Horizonte', 'Nova Lima'].map((name, i) => ({
      name, weather: [{ main: i === 0 ? 'Clouds' : 'Rain', description: i === 0 ? 'Nuvens dispersas' : 'Chuva moderada' }],
      main: { temp: 24 - i, humidity: 74 }, wind: { speed: 2.6 }
    })),
    '/f1/sessions/next': ['Classificação', 'Corrida'].map((name, i) => ({
      id: String(i + 1), name, meetingName: 'Grande Prêmio de São Paulo', date: date(0.06 + i), status: 'Agendada'
    })),
    '/f1/standings': ['Lando Norris', 'Max Verstappen', 'Gabriel Bortoleto'].map((driverName, i) => ({
      id: String(i + 1), position: i + 1, driverName, constructorName: ['McLaren', 'Red Bull Racing', 'Audi'][i], points: 318 - 12 * i, wins: 1
    })),
    '/f1/weather/latest': { trackTemperature: 32, airTemperature: 24, humidity: 55, rainfall: 0 },
    '/f1/circuits/next': { name: 'Interlagos', location: 'São Paulo, Brasil', laps: 71, lengthKm: 4.309 },
    '/reading/library': books,
    '/reading/books/1': { ...books[0], notes: [] },
    '/reading/stats/pulse': [16, 0, 42, 31, 12, 18, 28].map((pages, i) => ({ day: ['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'][i], pages })),
    '/reading/stats/summary': { currentStreak: 5 },
    '/reading/goal': { targetBooks: 12, readBooks: 1 },
    '/sports/preferences': { trackedTeams: [], trackedLeagues: [] },
    '/gaming/news': ['Novas pistas e corridas de resistência', 'Guia das missões de inverno', 'Atualização das cavernas', 'Desafios de estratégia'].map((title, i) => ({
      id: String(i), title, game: ['Racing', 'Aventura', 'Minecraft', 'Estratégia'][i], publishedAt: date(-i)
    })),
    '/gaming/radar/overview': { releasesThisWeek: 3, totalUpcoming: 3 },
    '/lms-favorite/watchlist/movies': [{ id: '1', title: 'Sinais' }, { id: '2', title: 'Uma noite em Marte' }],
    '/gaming/radar/upcoming': ['Sinais', 'Uma noite em Marte', 'Corrida contra o tempo'].map((title, i) => ({
      tmdbId: String(i + 1), title, type: 'MOVIE', releaseDate: date(3 + i).slice(0, 10), description: 'Ficção científica.'
    })),
    '/lms-filmes/movies/popular': { results: ['Horizonte de eventos', 'O grande retorno', 'Gravidade zero', 'Polaris'].map((title, i) => ({
      id: i + 1, title, vote_average: 8.2 - i / 10, release_date: date(), overview: 'Uma missão científica revela novas pistas sobre um planeta desconhecido.'
    })) },
    '/lms-rating/stats/balance/list': [{ name: 'Filmes', value: 42, color: '#f59e0b' }, { name: 'Séries', value: 24, color: '#a855f7' }],
    '/finance/subscriptions': ['Streaming', 'Armazenamento', 'Música'].map((name, i) => ({
      id: String(i + 1), name, category: i ? 'Outros' : 'Entretenimento', price: 24.9 + i, billingCycle: 'Mensal', nextPayment: date(i + 2).slice(0,10), color: '#a855f7'
    })),
    '/travel/trips': [trip], '/travel/trips/1': trip,
    '/notes': [{ id: '1', content: 'Conferir os horários da **corrida**.', title: 'Agenda do fim de semana', pinned: true, color: 'teal', createdAt: date() }]
  };
}

export async function mockApp(page, data = exampleData()) {
  // Sessão sintética só para a interface isolada. Nenhum token real ou servidor ativo.
  await page.context().addCookies([
    { name: 'auth_token', value: 'test.' + Buffer.from('{"id":"demo"}').toString('base64url') + '.fixture', url: 'http://127.0.0.1:4176' },
    { name: 'user_data', value: encodeURIComponent('{"nickname":"Lucas"}'), url: 'http://127.0.0.1:4176' }
  ]);
  const calls = [];
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4176' && !url.pathname.startsWith('/api/')) return route.continue();
    if (!['xhr', 'fetch'].includes(route.request().resourceType())) return route.abort();
    const path = url.pathname.replace(/^\/api\/v1/, '');
    calls.push(path);
    if (path === '/notifications/custom' && route.request().method() === 'POST') {
      const reminder = { ...route.request().postDataJSON(), id: 'new', userId: 'demo', createdAt: new Date().toISOString() };
      data[path] = [reminder, ...(data[path] ?? [])];
      return route.fulfill({ json: reminder });
    }
    if (path === '/notifications/read-all' && route.request().method() === 'POST') {
      for (const item of data['/notifications']) item.isRead = true;
    }
    if (path.startsWith('/notifications/') && path.endsWith('/read') && route.request().method() === 'PATCH') {
      const item = data['/notifications'].find(item => item.id === path.split('/')[2]);
      if (item) item.isRead = true;
    }
    const response = path === '/notifications/unread-count'
      ? data['/notifications'].filter(item => !item.isRead).length : (data[path] ?? []);
    return route.fulfill({ json: response, headers: {
      'access-control-allow-origin': 'http://127.0.0.1:4176',
      'access-control-allow-credentials': 'true',
    }});
  });
  return calls;
}
