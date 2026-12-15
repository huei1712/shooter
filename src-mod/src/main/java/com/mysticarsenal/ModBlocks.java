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

    public static final RegistryObject<Block> SEAL_GATE = BLOCKS.register("seal_gate",
            () -> new com.mysticarsenal.block.SealBlock(shrine(10)));
    public static final RegistryObject<Block> SEAL_RUNE = BLOCKS.register("seal_rune",
            () -> new com.mysticarsenal.block.SealRuneBlock(shrine(0).lightLevel(s -> s.getValue(com.mysticarsenal.block.SealRuneBlock.LIT) ? 15 : 6)));
    public static final RegistryObject<Block> TRAP_TURRET = BLOCKS.register("trap_turret",
            () -> new com.mysticarsenal.block.TrapTurretBlock(BlockBehaviour.Properties.of().mapColor(MapColor.STONE)
                    .strength(30.0F, 1200.0F).requiresCorrectToolForDrops().sound(SoundType.DEEPSLATE_BRICKS)));

    public static final DeferredRegister<net.minecraft.world.level.block.entity.BlockEntityType<?>> BLOCK_ENTITIES =
            DeferredRegister.create(ForgeRegistries.BLOCK_ENTITY_TYPES, MysticArsenal.MODID);
    @SuppressWarnings("ConstantConditions")
    public static final RegistryObject<net.minecraft.world.level.block.entity.BlockEntityType<com.mysticarsenal.block.TrapTurretBlockEntity>> TURRET_BE =
            BLOCK_ENTITIES.register("trap_turret", () -> net.minecraft.world.level.block.entity.BlockEntityType.Builder
                    .of(com.mysticarsenal.block.TrapTurretBlockEntity::new, TRAP_TURRET.get()).build(null));

    static {
        ModItems.ITEMS.register("rune_pedestal", () -> new BlockItem(RUNE_PEDESTAL.get(), new Item.Properties()));
        ModItems.ITEMS.register("rune_tablet", () -> new BlockItem(RUNE_TABLET.get(), new Item.Properties()));
        ModItems.ITEMS.register("summon_altar", () -> new BlockItem(SUMMON_ALTAR.get(), new Item.Properties()));
        ModItems.ITEMS.register("seal_gate", () -> new BlockItem(SEAL_GATE.get(), new Item.Properties()));
        ModItems.ITEMS.register("seal_rune", () -> new BlockItem(SEAL_RUNE.get(), new Item.Properties()));
        ModItems.ITEMS.register("trap_turret", () -> new BlockItem(TRAP_TURRET.get(), new Item.Properties()));
    }

    private ModBlocks() {}
}
