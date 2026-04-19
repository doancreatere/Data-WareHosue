using OLAPWebApi.DTOs;

namespace OLAPWebApi.Services;

public interface ISsasService
{
    List<string> GetCubeList();
    CubeMetadataDetail GetCubeMetadata(string cubeName);
    CubeQueryData ExecuteMdxQuery(string cubeName, string mdxQuery);
}
