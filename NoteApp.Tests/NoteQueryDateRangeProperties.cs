using FsCheck;
using FsCheck.Fluent;
using FsCheck.Xunit;
using NoteApp.Models.Request;

namespace NoteApp.Tests
{
    public class NoteQueryDateRangeProperties
    {
        private static readonly DateTimeOffset Epoch = new(2000, 1, 1, 0, 0, 0, TimeSpan.Zero);

        // Feature: ui-remake-and-search-filter, Property 2: Inverted date range is rejected
        // **Validates: Requirements 1.8**
        [Property(MaxTest = 100)]
        public bool InvertedRangeIsRejectedAndOrderedRangeIsAccepted(int a, int b, bool hasFrom, bool hasTo)
        {
            // Offsets in seconds from a fixed epoch keep the values inside DateTimeOffset's range.
            var first = Epoch.AddSeconds(a);
            var second = Epoch.AddSeconds(b);

            // Inverted: From strictly later than To -> must report an error.
            var inverted = first > second
                ? new NoteQuery { From = first, To = second }
                : new NoteQuery { From = second, To = first };
            var invertedRejected = first == second || inverted.Validate().Count > 0;

            // Not inverted (From <= To), all other fields default/valid -> no errors.
            var ordered = new NoteQuery
            {
                From = hasFrom ? (first <= second ? first : second) : null,
                To = hasTo ? (first <= second ? second : first) : null
            };
            var orderedAccepted = ordered.Validate().Count == 0;

            return invertedRejected && orderedAccepted;
        }
    }
}
