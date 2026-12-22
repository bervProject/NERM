using System.Text.RegularExpressions;
using MongoDB.Bson;
using MongoDB.Driver;
using NoteApp.Models;
using NoteApp.Models.Request;

namespace NoteApp.Services
{
    public static class NoteFilterBuilder
    {
        public static FilterDefinition<Note> BuildFilter(NoteQuery q)
        {
            var fb = Builders<Note>.Filter;
            var parts = new List<FilterDefinition<Note>>();

            if (!string.IsNullOrEmpty(q.Keyword))
            {
                var regex = new BsonRegularExpression(Regex.Escape(q.Keyword), "i");
                parts.Add(fb.Or(
                    fb.Regex(n => n.Title, regex),
                    fb.Regex(n => n.Description, regex)));
            }

            var tags = q.Tags?.Where(t => !string.IsNullOrWhiteSpace(t)).ToList();
            if (tags is { Count: > 0 })
            {
                parts.Add(q.TagMode == "all"
                    ? fb.All(n => n.Tags, tags)
                    : fb.AnyIn(n => n.Tags, tags));
            }

            if (q.From.HasValue)
                parts.Add(fb.Gte(DateField(q), q.From.Value));

            if (q.To.HasValue)
            {
                var to = q.To.Value;
                // A date without a time component covers the whole day.
                if (to.TimeOfDay == TimeSpan.Zero)
                    to = to.AddDays(1).AddTicks(-1);
                parts.Add(fb.Lte(DateField(q), to));
            }

            return parts.Count == 0 ? fb.Empty : fb.And(parts);
        }

        public static SortDefinition<Note> BuildSort(NoteQuery q)
        {
            var sb = Builders<Note>.Sort;
            var field = q.SortBy switch
            {
                "title" => nameof(Note.Title),
                "created" => nameof(Note.CreateDateTimeOffset),
                _ => nameof(Note.UpdateDateTimeOffset),
            };
            var primary = q.SortDir == "asc" ? sb.Ascending(field) : sb.Descending(field);
            return sb.Combine(primary, sb.Ascending("_id"));
        }

        private static string DateField(NoteQuery q) =>
            q.DateField == "created"
                ? nameof(Note.CreateDateTimeOffset)
                : nameof(Note.UpdateDateTimeOffset);
    }
}
