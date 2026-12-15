package com.mysticarsenal;

import com.mysticarsenal.block.RunePedestalBlock;
import com.mysticarsenal.block.RuneTabletBlock;
import com.mysticarsenal.block.SummonAltarBlock;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.Item;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.SoundType;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.material.MapColor;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.ForgeRegistries;
import net.minecraftforge.registries.RegistryObject;

public final class ModBlocks {
    public static final DeferredRegister<Block> BLOCKS = DeferredRegister.create(ForgeRegistries.BLOCKS, MysticArsenal.MODID);

    /** Khoi cua den: khong the pha (nhu bedrock), phat sang nhe. */
    private static BlockBehaviour.Properties shrine(int light) {
        return BlockBehaviour.Properties.of().mapColor(MapColor.STONE).strength(-1.0F, 3600000.0F)
                .noLootTable().sound(SoundType.DEEPSLATE_BRICKS).lightLevel(s -> light);
    }

    public static final RegistryObject<Block> RUNE_PEDESTAL = BLOCKS.register("rune_pedestal",
            () -> new RunePedestalBlock(shrine(7)));
    public static final RegistryObject<Block> RUNE_TABLET = BLOCKS.register("rune_tablet",
            () -> new RuneTabletBlock(shrine(9)));
    public static final RegistryObject<Block> SUMMON_ALTAR = BLOCKS.register("summon_altar",
            () -> new SummonAltarBlock(shrine(12)));

    static {
        ModItems.ITEMS.register("rune_pedestal", () -> new BlockItem(RUNE_PEDESTAL.get(), new Item.Properties()));
        ModItems.ITEMS.register("rune_tablet", () -> new BlockItem(RUNE_TABLET.get(), new Item.Properties()));
        ModItems.ITEMS.register("summon_altar", () -> new BlockItem(SUMMON_ALTAR.get(), new Item.Properties()));
    }

    private ModBlocks() {}
}
