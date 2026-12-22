using FsCheck;
using FsCheck.Fluent;
using FsCheck.Xunit;
using NoteApp.Models;

namespace NoteApp.Tests;

// Feature: ui-remake-and-search-filter, Property 11: Distinct tags endpoint
[Collection(MongoCollection.Name)]
public class NoteTagsProperties
{
    // Small pool forces duplicates across notes; "" is dropped by the controller.
    private static readonly string[] TagPool = { "Life", "Career", "Fun", "Work", "life", "" };

    private readonly MongoFixture _mongo;

    public NoteTagsProperties(MongoFixture mongo) => _mongo = mongo;

    private static Gen<Note> NoteGen =>
        from n in Gen.Choose(0, 5)
        from tags in Gen.ArrayOf(Gen.Elements(TagPool), n)
        select new Note
        {
            Id = Guid.NewGuid(),
            Title = "t",
            Description = "d",
            Tags = tags.ToList(),
            CreateDateTimeOffset = DateTimeOffset.UtcNow,
            UpdateDateTimeOffset = DateTimeOffset.UtcNow,
        };

    /// <summary>**Validates: Requirements 8.3**</summary>
    [Property(MaxTest = 100)]
    public Property TagsEndpointReturnsExactlyTheDistinctUsedTags()
    {
        var gen = from n in Gen.Choose(0, 15)
                  from notes in Gen.ArrayOf(NoteGen, n)
                  select notes.ToList();

        return Prop.ForAll(gen.ToArbitrary(), notes =>
        {
            var expected = notes.SelectMany(n => n.Tags)
                .Where(t => t.Length > 0)
                .Distinct()
                .OrderBy(t => t, StringComparer.Ordinal)
                .ToList();

            var actual = _mongo.SeedAndGetTags(notes);

            return actual.Count == actual.Distinct().Count()
                && expected.SequenceEqual(actual);
        });
    }
}
