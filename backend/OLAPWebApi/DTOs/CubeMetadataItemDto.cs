namespace OLAPWebApi.DTOs;

public class CubeMetadataItemDto
{
    public string UniqueName { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? DimensionUniqueName { get; set; }
}