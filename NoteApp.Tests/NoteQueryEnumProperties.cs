using FsCheck;
using FsCheck.Fluent;
using FsCheck.Xunit;
using NoteApp.Models.Request;

namespace NoteApp.Tests;

// Feature: ui-remake-and-search-filter, Property 3: Unrecognized enum values are rejected
public class NoteQueryEnumProperties
{
    private static readonly Dictionary<string, string[]> Allowed = new()
    {
        [nameof(NoteQuery.TagMode)] = new[] { "any", "all" },
        [nameof(NoteQuery.DateField)] = new[] { "created", "updated" },
        [nameof(NoteQuery.SortBy)] = new[] { "title", "created", "updated" },
        [nameof(NoteQuery.SortDir)] = new[] { "asc", "desc" },
    };

    private static NoteQuery WithValue(string param, string value)
    {
        var q = new NoteQuery();
        switch (param)
        {
            case nameof(NoteQuery.TagMode): q.TagMode = value; break;
            case nameof(NoteQuery.DateField): q.DateField = value; break;
            case nameof(NoteQuery.SortBy): q.SortBy = value; break;
            case nameof(NoteQuery.SortDir): q.SortDir = value; break;
        }
        return q;
    }

    /// <summary>Generates a parameter name, plus a value that is either arbitrary text or a near miss of an allowed value.</summary>
    private static Gen<(string Param, string Value)> ParamAndValue()
    {
        var names = Allowed.Keys.ToArray();
        return Gen.Elements(names).SelectMany(p =>
        {
            var nearMisses = Allowed[p].SelectMany(a => new[]
            {
                a.ToUpperInvariant(), a + " ", " " + a, a + "x", a.Substring(0, a.Length - 1), "", "null"
            }).ToArray();
            var value = Gen.OneOf(
                Gen.Elements(nearMisses),
                ArbMap.Default.GeneratorFor<string>().Select(s => s ?? ""));
            return value.Select(v => (p, v));
        });
    }

    /// <summary>**Validates: Requirements 1.9**</summary>
    [Fact]
    public void UnrecognizedValuesAreRejectedAndAllowedValuesAccepted()
    {
        var prop = Prop.ForAll(ParamAndValue().ToArbitrary(), pv =>
        {
            var errors = WithValue(pv.Param, pv.Value).Validate();
            var isAllowed = Allowed[pv.Param].Contains(pv.Value);
            return isAllowed
                ? errors.Count == 0
                : errors.Count >= 1 && errors.Any(e => e.Contains(pv.Param));
        });
        Check.One(Config.QuickThrowOnFailure.WithMaxTest(200), prop);
    }

    /// <summary>**Validates: Requirements 1.9**</summary>
    [Fact]
    public void EveryAllowedValueIsAccepted()
    {
        foreach (var (param, values) in Allowed)
            foreach (var v in values)
                Assert.Empty(WithValue(param, v).Validate());
    }

    /// <summary>**Validates: Requirements 1.9**</summary>
    [Fact]
    public void NullValueIsRejected()
    {
        foreach (var param in Allowed.Keys)
        {
            var errors = WithValue(param, null!).Validate();
            Assert.Contains(errors, e => e.Contains(param));
        }
    }
}
