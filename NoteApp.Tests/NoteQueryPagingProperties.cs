using FsCheck;
using FsCheck.Fluent;
using FsCheck.Xunit;
using NoteApp.Models.Request;

namespace NoteApp.Tests;

// Feature: ui-remake-and-search-filter, Property 6: Paging bounds validation
public class NoteQueryPagingProperties
{
    private static bool HasPageSizeError(NoteQuery q) =>
        q.Validate().Any(e => e.StartsWith(nameof(NoteQuery.PageSize) + " "));

    private static bool HasPageError(NoteQuery q) =>
        q.Validate().Any(e => e.StartsWith(nameof(NoteQuery.Page) + " "));

    /// <summary>**Validates: Requirements 2.6**</summary>
    [Property(MaxTest = 200)]
    public bool PageSizeErrorExactlyWhenOutsideOneToHundred(int pageSize)
    {
        var q = new NoteQuery { PageSize = pageSize };
        return HasPageSizeError(q) == (pageSize < 1 || pageSize > 100);
    }

    /// <summary>**Validates: Requirements 2.7**</summary>
    [Property(MaxTest = 200)]
    public bool PageErrorExactlyWhenBelowOne(int page)
    {
        var q = new NoteQuery { Page = page };
        return HasPageError(q) == (page < 1);
    }

    /// <summary>**Validates: Requirements 2.6, 2.7**</summary>
    [Property(MaxTest = 200)]
    public Property BoundaryValuesNearLimitsAreClassifiedCorrectly()
    {
        var sizes = Gen.Elements(-1, 0, 1, 2, 99, 100, 101, int.MinValue, int.MaxValue);
        return Prop.ForAll(sizes.ToArbitrary(), size =>
            HasPageSizeError(new NoteQuery { PageSize = size }) == (size < 1 || size > 100));
    }
}
