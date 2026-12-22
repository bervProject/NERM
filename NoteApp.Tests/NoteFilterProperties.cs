using FsCheck;
using FsCheck.Fluent;
using FsCheck.Xunit;
using NoteApp.Models;
using NoteApp.Models.Request;

namespace NoteApp.Tests;

// Feature: ui-remake-and-search-filter, Property 1: Combined filter matches the reference model
[Collection(MongoCollection.Name)]
public class NoteFilterProperties
{
    private static readonly string[] TagPool = { "Life", "Career", "Fun", "Work" };
    private static readonly char[] TextAlphabet = "aAbB .*+?()[]{}|\\^$".ToCharArray();
    private static readonly DateTimeOffset Epoch = new(2026, 1, 1, 0, 0, 0, TimeSpan.Zero);
    private const int MaxNotes = 30; // fits in one page of 100

    private readonly MongoFixture _mongo;

    public NoteFilterProperties(MongoFixture mongo) => _mongo = mongo;

    public record Scenario(List<Note> Notes, NoteQuery Query);

    private static Gen<string> TextGen(int maxLen) =>
        from len in Gen.Choose(0, maxLen)
        from chars in Gen.ArrayOf(Gen.Elements(TextAlphabet), len)
        select new string(chars);

    private static Gen<List<string>> TagsGen =>
        from n in Gen.Choose(0, 3)
        from tags in Gen.ArrayOf(Gen.Elements(TagPool), n)
        select tags.Distinct().ToList();

    private static Gen<DateTimeOffset> DateGen =>
        from hours in Gen.Choose(0, 24 * 10)
        select Epoch.AddHours(hours);

    private static Gen<Note> NoteGen =>
        from title in TextGen(8)
        from desc in TextGen(12)
        from tags in TagsGen
        from created in DateGen
        from updated in DateGen
        select new Note
        {
            Id = Guid.NewGuid(),
            Title = title,
            Description = desc,
            Tags = tags,
            CreateDateTimeOffset = created,
            UpdateDateTimeOffset = updated,
        };

    private static Gen<NoteQuery> QueryGen(List<Note> notes)
    {
        // Mix random keywords with substrings of real notes so matches actually occur.
        var keywordGen = Gen.OneOf(
            Gen.Constant<string?>(null),
            TextGen(3).Select(s => (string?)s),
            Gen.Elements(".", ".*", "(", "[a", "a|b", "\\", "$", "^a", "+")
                .Select(s => (string?)s),
            notes.Count == 0
                ? Gen.Constant<string?>(null)
                : from note in Gen.Elements(notes.ToArray())
                  let text = note.Title.Length > 0 ? note.Title : note.Description
                  from start in Gen.Choose(0, text.Length)
                  from len in Gen.Choose(0, text.Length - start)
                  select (string?)text.Substring(start, len).ToUpperInvariant());

        var dateOptGen = Gen.OneOf(
            Gen.Constant<DateTimeOffset?>(null),
            DateGen.Select(d => (DateTimeOffset?)d),
            // Midnight values exercise the "whole day" rule for the end date.
            Gen.Choose(0, 10).Select(d => (DateTimeOffset?)Epoch.AddDays(d)));

        return from keyword in keywordGen
               from tags in TagsGen
               from useTags in Gen.Elements(true, false)
               from mode in Gen.Elements("any", "all")
               from field in Gen.Elements("created", "updated")
               from a in dateOptGen
               from b in dateOptGen
               select new NoteQuery
               {
                   Keyword = keyword,
                   Tags = useTags ? tags : null,
                   TagMode = mode,
                   DateField = field,
                   From = a,
                   To = b,
                   PageSize = 100,
               };
    }

    private static Gen<Scenario> ScenarioGen =>
        from n in Gen.Choose(0, MaxNotes)
        from notes in Gen.ArrayOf(NoteGen, n)
        from q in QueryGen(notes.ToList())
        select new Scenario(notes.ToList(), q);

    // In-memory reference predicate for requirements 1.1-1.7.
    public static bool Matches(Note n, NoteQuery q)
    {
        if (!string.IsNullOrEmpty(q.Keyword))
        {
            var k = q.Keyword;
            if (!n.Title.Contains(k, StringComparison.OrdinalIgnoreCase)
                && !n.Description.Contains(k, StringComparison.OrdinalIgnoreCase))
                return false;
        }

        var tags = q.Tags?.Where(t => !string.IsNullOrWhiteSpace(t)).ToList();
        if (tags is { Count: > 0 })
        {
            var ok = q.TagMode == "all"
                ? tags.All(t => n.Tags.Contains(t))
                : tags.Any(t => n.Tags.Contains(t));
            if (!ok) return false;
        }

        var date = q.DateField == "created" ? n.CreateDateTimeOffset : n.UpdateDateTimeOffset;
        if (q.From.HasValue && date < q.From.Value) return false;
        if (q.To.HasValue)
        {
            var to = q.To.Value;
            if (to.TimeOfDay == TimeSpan.Zero) to = to.AddDays(1).AddTicks(-1);
            if (date > to) return false;
        }

        return true;
    }

    /// <summary>**Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7**</summary>
    [Property(MaxTest = 100)]
    public Property CombinedFilterMatchesReferenceModel()
    {
        return Prop.ForAll(ScenarioGen.ToArbitrary(), s =>
        {
            // Inverted ranges are rejected with 400 (req 1.8), which is outside this property.
            if (s.Query.From.HasValue && s.Query.To.HasValue && s.Query.From > s.Query.To)
                return true;

            var expected = s.Notes.Where(n => Matches(n, s.Query)).Select(n => n.Id).OrderBy(x => x).ToList();
            var result = _mongo.SeedAndGet(s.Notes, s.Query);
            var actual = result.Items.Select(n => n.Id).OrderBy(x => x).ToList();

            return expected.SequenceEqual(actual) && result.Total == expected.Count;
        });
    }

    /// <summary>**Validates: Requirements 1.6**</summary>
    [Fact]
    public void NoFiltersReturnsAllNotes()
    {
        var notes = Gen.ArrayOf(NoteGen, 5).Sample(1).Single().ToList();
        var result = _mongo.SeedAndGet(notes, new NoteQuery { PageSize = 100 });
        Assert.Equal(notes.Count, result.Total);
        Assert.Equal(notes.Select(n => n.Id).OrderBy(x => x), result.Items.Select(n => n.Id).OrderBy(x => x));
    }
}
