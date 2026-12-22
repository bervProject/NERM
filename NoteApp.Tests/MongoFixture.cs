using Microsoft.Extensions.Logging.Abstractions;
using MongoDB.Bson;
using MongoDB.Bson.Serialization;
using MongoDB.Bson.Serialization.Serializers;
using MongoDB.Driver;
using NoteApp.Controllers;
using NoteApp.Models;
using NoteApp.Models.Request;
using NoteApp.Models.Response;
using Testcontainers.MongoDb;

namespace NoteApp.Tests;

/// <summary>
/// Starts one MongoDB container for every test class in the "Mongo" collection.
/// Requires a running Docker daemon.
/// </summary>
public sealed class MongoFixture : IAsyncLifetime
{
    private readonly MongoDbContainer _container = new MongoDbBuilder("mongo:7").Build();
    private readonly object _gate = new();

    static MongoFixture()
    {
        // Driver 3.x refuses to serialize Guid with an Unspecified representation.
        // The app does not configure this itself (see Program.cs), so tests do it here.
        try
        {
            BsonSerializer.RegisterSerializer(new GuidSerializer(GuidRepresentation.Standard));
        }
        catch (BsonSerializationException)
        {
            // Already registered.
        }
    }

    public IMongoCollection<Note> Notes { get; private set; } = default!;

    public async Task InitializeAsync()
    {
        await _container.StartAsync();
        var client = new MongoClient(_container.GetConnectionString());
        Notes = client.GetDatabase("noteapp_tests").GetCollection<Note>("notes");
    }

    public Task DisposeAsync() => _container.DisposeAsync().AsTask();

    /// <summary>Replaces the collection contents with <paramref name="notes"/>.</summary>
    public async Task SeedAsync(IEnumerable<Note> notes)
    {
        await Notes.DeleteManyAsync(FilterDefinition<Note>.Empty);
        var list = notes.ToList();
        if (list.Count > 0)
            await Notes.InsertManyAsync(list);
    }

    /// <summary>Runs NoteController.GetAsync against the seeded collection.</summary>
    public async Task<PagedResult<Note>> GetAsync(NoteQuery query)
    {
        var controller = new NoteController(Notes, NullLogger<NoteController>.Instance);
        var result = await controller.GetAsync(query);
        return result.Value
            ?? throw new InvalidOperationException(
                $"Controller returned {result.Result?.GetType().Name} instead of a value.");
    }

    /// <summary>Seeds and queries in one step, serialized so concurrent properties never share the collection.</summary>
    public PagedResult<Note> SeedAndGet(IEnumerable<Note> notes, NoteQuery query)
    {
        lock (_gate)
        {
            SeedAsync(notes).GetAwaiter().GetResult();
            return GetAsync(query).GetAwaiter().GetResult();
        }
    }

    /// <summary>Seeds and calls NoteController.GetTagsAsync, serialized like <see cref="SeedAndGet"/>.</summary>
    public List<string> SeedAndGetTags(IEnumerable<Note> notes)
    {
        lock (_gate)
        {
            SeedAsync(notes).GetAwaiter().GetResult();
            var controller = new NoteController(Notes, NullLogger<NoteController>.Instance);
            return controller.GetTagsAsync().GetAwaiter().GetResult().ToList();
        }
    }
}

[CollectionDefinition(Name)]
public class MongoCollection : ICollectionFixture<MongoFixture>
{
    public const string Name = "Mongo";
}
