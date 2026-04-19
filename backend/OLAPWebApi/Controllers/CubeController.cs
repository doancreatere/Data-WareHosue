using Microsoft.AspNetCore.Mvc;
using OLAPWebApi.DTOs;
using OLAPWebApi.Services;

namespace OLAPWebApi.Controllers;

[ApiController]
[Route("api/cube")]
public class CubeController : ControllerBase
{
    private readonly ISsasService _ssasService;
    private readonly ILogger<CubeController> _logger;

    public CubeController(ISsasService ssasService, ILogger<CubeController> logger)
    {
        _ssasService = ssasService;
        _logger = logger;
    }

    [HttpGet("list")]
    public ActionResult<CubeListResponse> GetCubeList()
    {
        try
        {
            var cubes = _ssasService.GetCubeList();
            return Ok(new CubeListResponse { Success = true, Cubes = cubes });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to list SSAS cubes");
            return StatusCode(500, new { success = false, error = ex.Message });
        }
    }

    [HttpGet("metadata")]
    public ActionResult<CubeMetadataResponse> GetCubeMetadata([FromQuery] string cubeName)
    {
        if (string.IsNullOrWhiteSpace(cubeName))
        {
            return BadRequest(new { success = false, error = "cubeName is required." });
        }

        try
        {
            var metadata = _ssasService.GetCubeMetadata(cubeName);
            return Ok(new CubeMetadataResponse { Success = true, Metadata = metadata });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to get SSAS metadata for cube {CubeName}", cubeName);
            return StatusCode(500, new { success = false, error = ex.Message });
        }
    }

    [HttpPost("query")]
    public ActionResult<CubeQueryResponse> ExecuteQuery([FromQuery] string cubeName, [FromBody] CubeQueryRequest request)
    {
        if (string.IsNullOrWhiteSpace(cubeName))
        {
            return BadRequest(new { success = false, error = "cubeName is required." });
        }

        if (string.IsNullOrWhiteSpace(request.MdxQuery))
        {
            return BadRequest(new { success = false, error = "mdxQuery is required." });
        }

        try
        {
            var data = _ssasService.ExecuteMdxQuery(cubeName, request.MdxQuery);
            return Ok(new CubeQueryResponse { Success = true, CubeName = cubeName, Data = data });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "SSAS MDX query failed for cube {CubeName}", cubeName);
            return StatusCode(500, new { success = false, error = ex.Message });
        }
    }
}
