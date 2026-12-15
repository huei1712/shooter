package vn.huyenbinh.client;

import net.minecraft.client.renderer.entity.ArrowRenderer;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.core.BlockPos;
import net.minecraft.resources.ResourceLocation;
import vn.huyenbinh.HuyenBinh;
import vn.huyenbinh.entity.ChronoArrowEntity;

public class ChronoArrowRenderer extends ArrowRenderer<ChronoArrowEntity> {
    private static final ResourceLocation TEXTURE = new ResourceLocation(HuyenBinh.MODID, "textures/entity/chrono_arrow.png");

    public ChronoArrowRenderer(EntityRendererProvider.Context ctx) {
        super(ctx);
    }

    @Override
    protected int getBlockLightLevel(ChronoArrowEntity arrow, BlockPos pos) {
        return 15; // mui ten phat sang
    }

    @Override
    public ResourceLocation getTextureLocation(ChronoArrowEntity arrow) {
        return TEXTURE;
    }
}
