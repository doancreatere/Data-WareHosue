namespace OLAPWebApi.DTOs;

public class CubeMetadataResponse
{
    public bool Success { get; set; }
    public CubeMetadataDetail Metadata { get; set; } = new();
}

public class CubeMetadataDetail
{
    public string CubeName { get; set; } = string.Empty;
    public List<CubeMetadataItemDto> Hierarchies { get; set; } = [];
    public List<CubeMetadataItemDto> Measures { get; set; } = [];
}