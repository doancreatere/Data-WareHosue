namespace OLAPWebApi.DTOs;

public class CubeQueryResponse
{
    public bool Success { get; set; }
    public string CubeName { get; set; } = string.Empty;
    public CubeQueryData Data { get; set; } = new();
}

public class CubeQueryData
{
    public List<CubeAxis> Axes { get; set; } = [];
    public List<CubeCell> Cells { get; set; } = [];
    public List<string> DetailColumns { get; set; } = [];
    public List<List<object?>> DetailRows { get; set; } = [];
}

public class CubeAxis
{
    public List<CubeTuple> Tuples { get; set; } = [];
}

public class CubeTuple
{
    public List<CubeTupleMember> Members { get; set; } = [];
}

public class CubeTupleMember
{
    public string Name { get; set; } = string.Empty;
    public string UniqueName { get; set; } = string.Empty;
}

public class CubeCell
{
    public object? Value { get; set; }
    public string FormattedValue { get; set; } = string.Empty;
}