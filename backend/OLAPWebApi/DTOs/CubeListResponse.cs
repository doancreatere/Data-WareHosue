namespace OLAPWebApi.DTOs;

public class CubeListResponse
{
    public bool Success { get; set; }
    public List<string> Cubes { get; set; } = [];
}