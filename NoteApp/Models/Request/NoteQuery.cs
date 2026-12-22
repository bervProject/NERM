namespace NoteApp.Models.Request
{
    public class NoteQuery
    {
        public const int MaxPageSize = 100;

        private static readonly string[] TagModes = { "any", "all" };
        private static readonly string[] DateFields = { "created", "updated" };
        private static readonly string[] SortFields = { "title", "created", "updated" };
        private static readonly string[] SortDirs = { "asc", "desc" };

        public string? Keyword { get; set; }
        public List<string>? Tags { get; set; }
        public string TagMode { get; set; } = "any";
        public string DateField { get; set; } = "updated";
        public DateTimeOffset? From { get; set; }
        public DateTimeOffset? To { get; set; }
        public string SortBy { get; set; } = "updated";
        public string SortDir { get; set; } = "desc";
        public int Page { get; set; } = 1;
        public int PageSize { get; set; } = 10;

        /// <summary>Returns one message per problem; an empty list means the query is valid.</summary>
        public IReadOnlyList<string> Validate()
        {
            var errors = new List<string>();

            if (!IsOneOf(TagMode, TagModes))
                errors.Add($"{nameof(TagMode)} must be one of: {string.Join(", ", TagModes)}.");
            if (!IsOneOf(DateField, DateFields))
                errors.Add($"{nameof(DateField)} must be one of: {string.Join(", ", DateFields)}.");
            if (!IsOneOf(SortBy, SortFields))
                errors.Add($"{nameof(SortBy)} must be one of: {string.Join(", ", SortFields)}.");
            if (!IsOneOf(SortDir, SortDirs))
                errors.Add($"{nameof(SortDir)} must be one of: {string.Join(", ", SortDirs)}.");
            if (From.HasValue && To.HasValue && From.Value > To.Value)
                errors.Add($"{nameof(From)} must not be later than {nameof(To)}.");
            if (Page < 1)
                errors.Add($"{nameof(Page)} must be at least 1.");
            if (PageSize < 1 || PageSize > MaxPageSize)
                errors.Add($"{nameof(PageSize)} must be between 1 and {MaxPageSize}.");

            return errors;
        }

        private static bool IsOneOf(string? value, string[] allowed) =>
            value != null && Array.IndexOf(allowed, value) >= 0;
    }
}
