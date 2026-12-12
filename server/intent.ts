// Fixed examples keep classification reproducible, even when no gateway is configured.
const examples = {
  restaurant:
    "supper takeaway dine buffet biryani noodles pasta sushi burgers kebabs tacos thali dining meal barbecue curry canteen kitchen dumplings ramen dhaba eatery grill potluck",
  cafe: "latte espresso croissant bakery pastry pastries cappuccino chai boba dessert cake pastries croissants breakfast pancakes bagels caffeine cuppa",
  park: "stroll greenery fresh air garden gardens nature trails birdwatching outdoor cycling green space jogging trek scenic sunset lawn wildflowers outdoors",
  museum:
    "paintings exhibitions sculptures heritage exhibits history culture artwork exhibition historic antiques science exhibit architecture sculpture arts",
  games:
    "chess gaming puzzles cards darts monopoly trivia karaoke snooker billiards sports badminton cricket football table tennis pool esports playstation",
  meeting:
    "brainstorm coworking catch up project review catchup collaborate sync revision library cowork study working revision session presentation planning",
  trip: "vacation sightseeing exploring attractions excursion explore tour roadtrip road trip adventure tourist beach getaway weekend away",
  cinema:
    "screening matinee romcom comedy thriller popcorn blockbuster flicks watch movies bollywood hollywood premiere screenings animation",
};
type Category = keyof typeof examples;
const tokenize = (s: string) => new Set(s.toLowerCase().match(/[a-z]+/g) ?? []);
const documents = Object.entries(examples).map(([name, words]) => ({
  name: name as Category,
  terms: tokenize(words),
}));
// Binary cosine similarity with category centroids. Unknown terms contribute no votes.
export function classify(text: string): Category[] {
  const query = tokenize(text);
  return documents
    .map(({ name, terms }) => ({
      name,
      score:
        [...query].filter((t) => terms.has(t)).length /
        Math.sqrt(terms.size * Math.max(1, query.size)),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.name);
}
