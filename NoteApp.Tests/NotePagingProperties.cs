using FsCheck;
using FsCheck.Fluent;
using FsCheck.Xunit;
using NoteApp.Models;
using NoteApp.Models.Request;

namespace NoteApp.Tests;

// Feature: ui-remake-and-search-filter, Property 5: Pages partition the result and total is stable
[Collection(MongoCollection.Name)]
public class NotePagingProperties
{
    private static readonly string[] TagPool = { "Life", "Career", "Fun", "Work" };
    private static readonly string[] TitlePool = { "a", "b", "c", "A", "B", "note", "Note", "" };
    private static readonly DateTimeOffset Epoch = new(2026, 1, 1, 0, 0, 0, TimeSpan.Zero);
    private const int MaxNotes = 30; // fits in one page of 100

    private readonly MongoFixture _mongo;

    public NotePagingProperties(MongoFixture mongo) => _mongo = mongo;

    public record Scenario(List<Note> Notes, NoteQuery Query);

    private static Gen<List<string>> TagsGen =>
        from n in Gen.Choose(0, 3)
        from tags in Gen.ArrayOf(Gen.Elements(TagPool), n)
        select tags.Distinct().ToList();

    private static Gen<DateTimeOffset> DateGen =>
        from hours in Gen.Choose(0, 24 * 3) // small range so sort ties occur
        select Epoch.AddHours(hours);

    private static Gen<Note> NoteGen =>
        from title in Gen.Elements(TitlePool)
        from tags in TagsGen
        from created in DateGen
        from updated in DateGen
        select new Note
        {
            Id = Guid.NewGuid(),
            Title = title,
            Description = "d",
            Tags = tags,
            CreateDateTimeOffset = created,
            UpdateDateTimeOffset = updated,
        };

    private static Gen<Scenario> ScenarioGen =>
        from n in Gen.Choose(0, MaxNotes)
        from notes in Gen.ArrayOf(NoteGen, n)
        from sortBy in Gen.Elements("title", "created", "updated")
        from sortDir in Gen.Elements("asc", "desc")
        from pageSize in Gen.Choose(1, 8)
        from useTags in Gen.Elements(true, false)
        from tags in TagsGen
        select new Scenario(notes.ToList(), new NoteQuery
        {
            Tags = useTags ? tags : null,
            SortBy = sortBy,
            SortDir = sortDir,
            PageSize = pageSize,
        });

    /// <summary>**Validates: Requirements 2.3, 2.4, 2.8**</summary>
    [Property(MaxTest = 100)]
    public Property PagesPartitionResultAndTotalIsStable()
    {
        return Prop.ForAll(ScenarioGen.ToArbitrary(), s =>
        {
            var q = s.Query;
            var expectedCount = s.Notes.Count(n => NoteFilterProperties.Matches(n, q));

            // Reference: the whole sorted result in a single page.
            var all = _mongo.SeedAndGet(s.Notes, Clone(q, 1, 100));
            var expectedIds = all.Items.Select(n => n.Id).ToList();
            if (all.Total != expectedCount || expectedIds.Count != expectedCount)
                return false;

            var pageCount = (expectedCount + q.PageSize - 1) / q.PageSize;
            var collected = new List<Guid>();
            for (var page = 1; page <= pageCount; page++)
            {
                var r = _mongo.GetAsync(Clone(q, page, q.PageSize)).GetAwaiter().GetResult();
                if (r.Total != expectedCount || r.Page != page || r.PageSize != q.PageSize)
                    return false;
                if (r.Items.Count == 0 || r.Items.Count > q.PageSize)
                    return false;
                collected.AddRange(r.Items.Select(n => n.Id));
            }

            if (!collected.SequenceEqual(expectedIds) || collected.Distinct().Count() != collected.Count)
                return false;

            // Pages beyond the last are empty with the same total.
            foreach (var page in new[] { pageCount + 1, pageCount + 5 })
            {
                var r = _mongo.GetAsync(Clone(q, page, q.PageSize)).GetAwaiter().GetResult();
                if (r.Items.Count != 0 || r.Total != expectedCount)
                    return false;
            }

            return true;
        });
    }

    private static NoteQuery Clone(NoteQuery q, int page, int pageSize) => new()
    {
        Keyword = q.Keyword,
        Tags = q.Tags,
        TagMode = q.TagMode,
        DateField = q.DateField,
        From = q.From,
        To = q.To,
        SortBy = q.SortBy,
        SortDir = q.SortDir,
        Page = page,
        PageSize = pageSize,
    };
}
