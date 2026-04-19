using Microsoft.AnalysisServices.AdomdClient;
using OLAPWebApi.DTOs;

namespace OLAPWebApi.Services;

public class SsasService : ISsasService
{
    private readonly string _connectionString;

    public SsasService(IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("SSAS_OLAP")
            ?? throw new InvalidOperationException("Missing SSAS_OLAP connection string.");
    }

    public List<string> GetCubeList()
    {
        using var connection = new AdomdConnection(_connectionString);
        connection.Open();

        var cubes = new List<string>();
        var schema = connection.GetSchemaDataSet(AdomdSchemaGuid.Cubes, null);

        foreach (System.Data.DataRow row in schema.Tables[0].Rows)
        {
            var cubeName = row["CUBE_NAME"]?.ToString();
            var cubeType = row["CUBE_TYPE"]?.ToString();

            if (!string.IsNullOrWhiteSpace(cubeName)
                && !cubeName.StartsWith('$')
                && string.Equals(cubeType, "CUBE", StringComparison.OrdinalIgnoreCase))
            {
                cubes.Add(cubeName);
            }
        }

        return cubes;
    }

    public CubeMetadataDetail GetCubeMetadata(string cubeName)
    {
        using var connection = new AdomdConnection(_connectionString);
        connection.Open();

        var hierarchies = new List<CubeMetadataItemDto>();
        var measures = new List<CubeMetadataItemDto>();

        var hierarchyRestrictions = new object?[] { null, null, cubeName };
        var hierarchySchema = connection.GetSchemaDataSet(AdomdSchemaGuid.Hierarchies, hierarchyRestrictions!);

        foreach (System.Data.DataRow row in hierarchySchema.Tables[0].Rows)
        {
            hierarchies.Add(new CubeMetadataItemDto
            {
                UniqueName = row["HIERARCHY_UNIQUE_NAME"]?.ToString() ?? string.Empty,
                Name = row["HIERARCHY_NAME"]?.ToString() ?? string.Empty,
                DimensionUniqueName = row["DIMENSION_UNIQUE_NAME"]?.ToString()
            });
        }

        var measureRestrictions = new object?[] { null, null, cubeName };
        var measureSchema = connection.GetSchemaDataSet(AdomdSchemaGuid.Measures, measureRestrictions!);

        foreach (System.Data.DataRow row in measureSchema.Tables[0].Rows)
        {
            measures.Add(new CubeMetadataItemDto
            {
                UniqueName = row["MEASURE_UNIQUE_NAME"]?.ToString() ?? string.Empty,
                Name = row["MEASURE_NAME"]?.ToString() ?? string.Empty
            });
        }

        return new CubeMetadataDetail
        {
            CubeName = cubeName,
            Hierarchies = hierarchies,
            Measures = measures
        };
    }

    private static string GetHierarchyCaption(string uniqueName, string fallbackName)
    {
        if (string.IsNullOrWhiteSpace(uniqueName))
        {
            return fallbackName;
        }

        var matches = System.Text.RegularExpressions.Regex.Matches(uniqueName, @"\[([^\]]+)\]");
        if (matches.Count >= 2)
        {
            return matches[1].Groups[1].Value;
        }

        return fallbackName;
    }

    private static string GetTupleCaption(CubeTuple tuple)
    {
        var parts = tuple.Members
            .Select(member => member.Name)
            .Where(name => !string.IsNullOrWhiteSpace(name))
            .ToList();

        return parts.Count > 0 ? string.Join(" / ", parts) : "Value";
    }

    public CubeQueryData ExecuteMdxQuery(string cubeName, string mdxQuery)
    {
        using var connection = new AdomdConnection(_connectionString);
        connection.Open();

        using var command = new AdomdCommand(mdxQuery, connection);
        var cellSet = command.ExecuteCellSet();

        var result = new CubeQueryData();

        foreach (var axis in cellSet.Axes)
        {
            var cubeAxis = new CubeAxis();

            foreach (var position in axis.Positions)
            {
                var tuple = new CubeTuple();

                foreach (var member in position.Members)
                {
                    tuple.Members.Add(new CubeTupleMember
                    {
                        Name = member.Caption,
                        UniqueName = member.UniqueName
                    });
                }

                cubeAxis.Tuples.Add(tuple);
            }

            result.Axes.Add(cubeAxis);
        }

        for (var index = 0; index < cellSet.Cells.Count; index++)
        {
            var cell = cellSet.Cells[index];
            result.Cells.Add(new CubeCell
            {
                Value = cell.Value is DBNull ? null : cell.Value,
                FormattedValue = cell.FormattedValue ?? string.Empty
            });
        }

        var columnAxis = result.Axes.FirstOrDefault();
        var rowAxis = result.Axes.Count > 1 ? result.Axes[1] : null;
        var columnCount = Math.Max(columnAxis?.Tuples.Count ?? 0, 1);
        var columnLabels = columnAxis is not null && columnAxis.Tuples.Count > 0
            ? columnAxis.Tuples.Select(GetTupleCaption).ToList()
            : ["Value"];

        if (rowAxis is not null && rowAxis.Tuples.Count > 0)
        {
            var firstTuple = cellSet.Axes.Count > 1 && cellSet.Axes[1].Positions.Count > 0
                ? cellSet.Axes[1].Positions[0]
                : null;
            var memberCount = rowAxis.Tuples[0].Members.Count;

            for (var memberIndex = 0; memberIndex < memberCount; memberIndex++)
            {
                var member = firstTuple?.Members[memberIndex];
                var fallbackName = rowAxis.Tuples[0].Members[memberIndex].Name;
                result.DetailColumns.Add(GetHierarchyCaption(member?.UniqueName ?? string.Empty, fallbackName));
            }

            result.DetailColumns.AddRange(columnLabels);

            for (var rowIndex = 0; rowIndex < rowAxis.Tuples.Count; rowIndex++)
            {
                var tuple = rowAxis.Tuples[rowIndex];
                var detailRow = tuple.Members.Select(member => (object?)member.Name).ToList();

                for (var columnIndex = 0; columnIndex < columnLabels.Count; columnIndex++)
                {
                    var cellIndex = (rowIndex * columnCount) + columnIndex;
                    detailRow.Add(result.Cells.ElementAtOrDefault(cellIndex)?.Value);
                }

                result.DetailRows.Add(detailRow);
            }

            return result;
        }

        if (columnLabels.Count > 0)
        {
            result.DetailColumns.AddRange(columnLabels);
            result.DetailRows.Add(result.Cells.Take(columnLabels.Count).Select(cell => cell.Value).ToList());
        }

        return result;
    }
}
