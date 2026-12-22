using FsCheck;
using FsCheck.Fluent;
using FsCheck.Xunit;
using NoteApp.Models;
using NoteApp.Models.Request;
namespace NoteApp.Tests;

// Feature: ui-remake-and-search-filter, Property 4: Results are ordered by the requested sort
[Collection(MongoCollection.Name)]
public class NoteSortProperties
{
    private static readonly char[] TitleAlphabet = "aAbBzZ09 _-".ToCharArray();
    private static readonly DateTimeOffset Epoch = new(2026, 1, 1, 0, 0, 0, TimeSpan.Zero);
    private const int MaxNotes = 30; // fits in one page of 100
    private readonly MongoFixture _mongo;

    public NoteSortProperties(MongoFixture mongo) => _mongo = mongo;

    public record Scenario(List<Note> Notes, string SortBy, string SortDir);

    // Small ranges so equal sort keys (ties) occur often.
    private static Gen<DateTimeOffset> DateGen =>
        from hours in Gen.Choose(0, 12)
        select Epoch.AddHours(hours);

    private static Gen<string> TitleGen =>
        from len in Gen.Choose(0, 3)
        from chars in Gen.ArrayOf(Gen.Elements(TitleAlphabet), len)
        select new string(chars);

    private static Gen<Note> NoteGen =>
        from title in TitleGen
        from created in DateGen
        from updated in DateGen
        select new Note
        {
            Id = Guid.NewGuid(),
            Title = title,
            Description = "d",
            Tags = new List<string>(),
            CreateDateTimeOffset = created,
            UpdateDateTimeOffset = updated,
        };

    private static Gen<Scenario> ScenarioGen =>
        from n in Gen.Choose(0, MaxNotes)
        from notes in Gen.ListOf(NoteGen, n)
        from sortBy in Gen.Elements("title", "created", "updated")
        from sortDir in Gen.Elements("asc", "desc")
        select new Scenario(notes.ToList(), sortBy, sortDir);

    private static IComparable Key(Note n, string sortBy) => sortBy switch
    {
        "title" => new OrdinalString(n.Title),
        "created" => n.CreateDateTimeOffset.UtcDateTime,
        _ => n.UpdateDateTimeOffset.UtcDateTime,
    };

    private sealed record OrdinalString(string Value) : IComparable
    {
        public int CompareTo(object? obj) => string.CompareOrdinal(Value, ((OrdinalString)obj!).Value);
    }

    /// <summary>**Validates: Requirements 2.1**</summary>
    [Property(MaxTest = 50)]
    public Property ResultsAreOrderedByRequestedSort()
    {
        return Prop.ForAll(ScenarioGen.ToArbitrary(), s =>
        {
            var query = new NoteQuery { SortBy = s.SortBy, SortDir = s.SortDir, PageSize = 100 };
            var result = _mongo.SeedAndGet(s.Notes, query);
            var items = result.Items;

            var sameSet = items.Select(i => i.Id).OrderBy(x => x)
                .SequenceEqual(s.Notes.Select(n => n.Id).OrderBy(x => x));

            var ordered = true;
            for (var i = 1; i < items.Count; i++)
            {
                var cmp = Key(items[i - 1], s.SortBy).CompareTo(Key(items[i], s.SortBy));
                if (s.SortDir == "asc" ? cmp > 0 : cmp < 0)
                    ordered = false;
            }

            return sameSet && ordered;
        });
    }

    /// <summary>**Validates: Requirements 2.1**</summary>
    [Fact]
    public void DefaultSortIsUpdatedDescending()
    {
        var notes = new List<Note>();
        for (var i = 0; i < 5; i++)
            notes.Add(new Note
            {
                Id = Guid.NewGuid(),
                Title = "t" + i,
                Description = "d",
                Tags = new List<string>(),
                CreateDateTimeOffset = Epoch,
                UpdateDateTimeOffset = Epoch.AddHours(i),
            });

        var result = _mongo.SeedAndGet(notes, new NoteQuery());

        Assert.Equal(new[] { "t4", "t3", "t2", "t1", "t0" }, result.Items.Select(n => n.Title));
    }
}
