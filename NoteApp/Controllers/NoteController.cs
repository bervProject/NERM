using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using MongoDB.Driver;
using NoteApp.Models;
using NoteApp.Models.Request;
using NoteApp.Models.Response;
using NoteApp.Services;

namespace NoteApp.Controllers
{
    [ApiController]
    [Route("[controller]")]
    public class NoteController : ControllerBase
    {

        private readonly ILogger<NoteController> _logger;
        private readonly IMongoCollection<Note> _notesCollection;

        [ActivatorUtilitiesConstructor]
        public NoteController(MongoClient mongoClient, ILogger<NoteController> logger)
            : this(mongoClient.GetDatabase("noteapp").GetCollection<Note>("notes"), logger)
        {
        }

        // Allows tests to supply any collection (e.g. one backed by a Testcontainers Mongo).
        public NoteController(IMongoCollection<Note> notesCollection, ILogger<NoteController> logger)
        {
            _logger = logger;
            _notesCollection = notesCollection;
        }

        [HttpGet]
        public async Task<ActionResult<PagedResult<Note>>> GetAsync([FromQuery] NoteQuery query)
        {
            var errors = query.Validate();
            if (errors.Count > 0)
            {
                return ValidationProblem(ToModelState(errors));
            }

            var filter = NoteFilterBuilder.BuildFilter(query);
            var sort = NoteFilterBuilder.BuildSort(query);

            var total = await _notesCollection.CountDocumentsAsync(filter);
            var items = await _notesCollection.Find(filter)
                .Sort(sort)
                .Skip((query.Page - 1) * query.PageSize)
                .Limit(query.PageSize)
                .ToListAsync();

            return new PagedResult<Note>(items, total, query.Page, query.PageSize);
        }

        [HttpGet("tags")]
        public async Task<IEnumerable<string>> GetTagsAsync()
        {
            var cursor = await _notesCollection.DistinctAsync<string>("Tags", FilterDefinition<Note>.Empty);
            var tags = await cursor.ToListAsync();
            return tags
                .Where(t => !string.IsNullOrEmpty(t))
                .Distinct()
                .OrderBy(t => t, StringComparer.Ordinal)
                .ToList();
        }

        private static ModelStateDictionary ToModelState(IReadOnlyList<string> errors)
        {
            var modelState = new ModelStateDictionary();
            foreach (var error in errors)
            {
                modelState.AddModelError("query", error);
            }
            return modelState;
        }

        [HttpGet("{id:guid}")]
        public async Task<Note?> GetAsyncById(Guid id)
        {
            var response = await _notesCollection.FindSync(note => note.Id == id).FirstAsync();
            return response;
        }

        [HttpPost]
        public async Task<Note> PostAsync(NoteRequest request)
        {
            var note = new Note
            {
                Id = Guid.NewGuid(),
                Title = request.Title,
                Description = request.Description,
                Tags = request.Tags,
                CreateDateTimeOffset = DateTimeOffset.Now,
                UpdateDateTimeOffset = DateTimeOffset.Now
            };
            await _notesCollection.InsertOneAsync(note);
            return note;
        }

        [HttpPut("{id:guid}")]
        public async Task<object> PutAsync(Guid id, NoteRequest request)
        {
            var filterBuilder = new FilterDefinitionBuilder<Note>();
            var updateBuilder = new UpdateDefinitionBuilder<Note>();
            var updateDefinition = updateBuilder
                .Set(x => x.Title, request.Title)
                .Set(x => x.Description, request.Description)
                .Set(x => x.Tags, request.Tags)
                .Set(x => x.UpdateDateTimeOffset, DateTimeOffset.Now);
            await _notesCollection.UpdateOneAsync(filterBuilder.Eq(x => x.Id, id), updateDefinition);
            return new { Id = id };
        }

        [HttpDelete("{id:guid}")]
        public async Task<object> DeleteAsync(Guid id)
        {
            var filterBuilder = new FilterDefinitionBuilder<Note>();
            await _notesCollection.DeleteOneAsync(filterBuilder.Eq(x => x.Id, id));
            return new { Id = id };
        }
    }
}