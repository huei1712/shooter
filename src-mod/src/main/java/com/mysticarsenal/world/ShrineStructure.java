package com.mysticarsenal.world;

import com.mojang.serialization.Codec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import com.mysticarsenal.Element;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.NoiseColumn;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.levelgen.structure.Structure;
import net.minecraft.world.level.levelgen.structure.StructureType;

import java.util.Optional;

/** Den nguyen to khong lo. Vi tri: mat dat (Overworld) hoac khoang trong (Nether). */
public class ShrineStructure extends Structure {
    public static final Codec<ShrineStructure> CODEC = RecordCodecBuilder.create(i -> i.group(
            settingsCodec(i),
            Codec.STRING.fieldOf("element").forGetter(s -> s.element.getSerializedName())
    ).apply(i, (settings, el) -> new ShrineStructure(settings, Element.byName(el))));

    private final Element element;

    public ShrineStructure(StructureSettings settings, Element element) {
        super(settings);
        this.element = element;
    }

    @Override
    protected Optional<GenerationStub> findGenerationPoint(GenerationContext ctx) {
        int x = ctx.chunkPos().getMiddleBlockX();
        int z = ctx.chunkPos().getMiddleBlockZ();
        int y;
        if (element == Element.FIRE) {
            NoiseColumn col = ctx.chunkGenerator().getBaseColumn(x, z, ctx.heightAccessor(), ctx.randomState());
            y = -1;
            for (int yy = 95; yy > 34; yy--) {
                if (!col.getBlock(yy - 1).isAir() && col.getBlock(yy).isAir() && col.getBlock(yy + 3).isAir()
                        && col.getBlock(yy - 1).getFluidState().isEmpty()) {
                    y = yy;
                    break;
                }
            }
            if (y < 0) y = 70;
        } else {
            // Lay do cao trung binh cua 5 diem (tam + 4 goc). Cho trung hoac co nuoc se duoc
            // ShrinePiece do nen mong xuong, nen khong tu choi xay o bat ky dau.
            int h = ShrinePiece.SIZE / 2;
            int sum = 0;
            for (int[] c : new int[][]{{0, 0}, {-h, -h}, {h, -h}, {-h, h}, {h, h}}) {
                sum += ctx.chunkGenerator().getFirstOccupiedHeight(x + c[0], z + c[1],
                        Heightmap.Types.WORLD_SURFACE_WG, ctx.heightAccessor(), ctx.randomState());
            }
            y = Math.max(sum / 5, ctx.chunkGenerator().getSeaLevel());
        }
        BlockPos origin = new BlockPos(x - ShrinePiece.SIZE / 2, y, z - ShrinePiece.SIZE / 2);
        int seed = ctx.random().nextInt(1 << 16);
        return Optional.of(new GenerationStub(origin, builder -> builder.addPiece(new ShrinePiece(element, origin, seed))));
    }

    @Override
    public StructureType<?> type() {
        return ModStructures.SHRINE.get();
    }
}
